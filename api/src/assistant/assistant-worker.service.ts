import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import {
  type AssistantCancellationReason,
  type AssistantFailureReason,
  type AssistantSettings,
  applicableTimeoutMinutes,
  exceedsDataLimit,
  freeSlots,
  type HermesRunContent,
  hermesRunRequest,
  hermesSessionId,
  isActionUsage,
  isTimedOut,
  isOfferedAssistantUsage,
  isPageUsage,
  isRequirementUsage,
  type OfferedAssistantUsage,
  type ReadElement,
  readsData,
  runOutcome,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { AppConfig } from '../config/app-config.js';
import { AssistantAvailability } from './assistant-availability.js';
import { AssistantContextService } from './assistant-context.service.js';
import {
  type AssistantQueue,
  DatabaseAssistantQueue,
  type PendingRequest,
  type RunningRequest,
} from './assistant-queue.service.js';
import {
  HermesClient,
  type HermesPort,
  HermesRefusedError,
  HermesUnreachableError,
  releaseHermesWork,
} from './hermes-client.service.js';
import { OrientationWorker } from './orientation-worker.service.js';
import type { PendingTurn } from './questioning-queue.service.js';
import { QuestioningWorker } from './questioning-worker.service.js';
import { tunnelHint } from './tunnel-hint.js';

/**
 * Intervalle entre deux passages : bien en deçà de l'heure au-delà de laquelle
 * Hermes oublie le résultat d'un travail (ADR-0022), et assez court pour qu'une
 * demande parte vite.
 */
const TICK_MS = 10_000;

/** Lecture des données avec les droits de l'auteur (AS17). */
export type AssistantReader = Pick<AssistantContextService, 'read'>;

/** Tours des séances de questionnement, servis dans la même file que les demandes (AO40). */
export type QuestioningTurns = Pick<QuestioningWorker, 'inProgress' | 'failOrphaned' | 'cancelAccessLost' | 'pending' | 'start'>;

/** Adresse et modèle effectifs de l'assistant, lus à chaque passage (RI5). */
export type AssistantAddress = Pick<InstallationSettingsService, 'assistantConnection' | 'assistantModel'>;

/**
 * Traitement de fond des demandes à l'assistant (AS37, ADR-0022 point 3), dans
 * le conteneur `api` : suit les demandes En cours chez Hermes, applique le délai
 * maximal, puis fait passer En cours les demandes En attente par ordre
 * d'arrivée, dans la limite du parallélisme. Absent sans clé de Hermes (AS25).
 *
 * Une demande part à l'adresse effective du moment et se termine à celle-ci,
 * même si un administrateur la change entre-temps (RI5). Le modèle effectif du
 * moment part avec le travail et vaut jusqu'à sa fin (reglages-installation ticket 04).
 *
 * Tout son état est en base : après un redémarrage de l'API, il reprend les
 * demandes En cours d'après leur identifiant de travail Hermes, sans les renvoyer (AS39).
 * Pas de nouvelle tentative après un échec (AS7).
 */
@Injectable()
export class AssistantWorker implements OnApplicationBootstrap, OnApplicationShutdown {
  private readonly logger = new Logger(AssistantWorker.name);
  private timer: NodeJS.Timeout | undefined;
  private busy = false;

  constructor(
    @Inject(AppConfig) private readonly config: Pick<AppConfig, 'assistantApiKey'>,
    @Inject(InstallationSettingsService) private readonly address: AssistantAddress,
    @Inject(DatabaseAssistantQueue) private readonly queue: AssistantQueue,
    @Inject(AssistantContextService) private readonly data: AssistantReader,
    @Inject(HermesClient) private readonly hermes: HermesPort,
    private readonly availability: AssistantAvailability,
    @Inject(OrientationWorker) private readonly orientation: Pick<OrientationWorker, 'inProgress' | 'tick'>,
    @Inject(QuestioningWorker) private readonly questioning: QuestioningTurns,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.config.assistantApiKey) return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
  }

  onApplicationShutdown(): void {
    clearInterval(this.timer);
  }

  /** Un passage ; jamais deux à la fois. */
  async tick(now: () => Date = () => new Date()): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const current = (await this.address.assistantConnection())?.url ?? null;
      await this.followRunning(now, current);
      await this.questioning.failOrphaned();
      await this.questioning.cancelAccessLost();
      // Sans adresse effective, les demandes restent En attente.
      if (!current) return;
      await this.startPending(now, current);
      // Les avis d'orientation passent après les demandes des BA (AO9).
      await this.orientation.tick(now);
    } catch (error) {
      this.logger.error(`passage du traitement de fond : ${error instanceof Error ? error.message : 'échec'}`);
    } finally {
      this.busy = false;
    }
  }

  /** Demandes En cours : délai, puis état du travail chez Hermes. */
  private async followRunning(now: () => Date, current: string | null): Promise<void> {
    for (const request of await this.queue.running()) {
      // Adresse notée au passage En cours (RI5) ; l'actuelle pour une demande plus ancienne.
      const url = request.hermesUrl ?? current;
      // Délai noté au passage En cours : une modification ultérieure ne le change pas (AS5).
      if (isTimedOut(request.readAt, request.timeoutMinutes, now())) {
        await this.fail(request, url, 'timeout');
        continue;
      }
      if (!url) continue;
      let run;
      try {
        run = await this.hermes.getRun(url, request.hermesRunId);
      } catch (error) {
        if (!(error instanceof HermesUnreachableError)) throw error;
        // Hermes momentanément muet : nouvel essai au passage suivant, le délai s'applique.
        this.availability.markUnreachable();
        continue;
      }
      this.availability.markReachable();
      const outcome = runOutcome(run);
      if (outcome.kind === 'running') continue;
      if (outcome.kind === 'failed') {
        await this.fail(request, url, outcome.reason);
        continue;
      }
      // Droits revérifiés avant d'enregistrer l'avis (AS8) : sinon, l'avis est jeté.
      const access = await this.queue.authorAccess(request.authorId, request.initiativeId);
      if (access !== 'ok') {
        await this.cancel(url, request.id, request.hermesRunId, access);
        continue;
      }
      // Annulée par l'auteur entre-temps : l'avis n'est pas gardé (AS6).
      await this.queue.answer(request.id, outcome.advice);
      await this.hermes.deleteSession(url, hermesSessionId(request.id));
    }
  }

  /**
   * Demandes et tours de séance En attente, premier arrivé, premier servi (AS4,
   * AO40), dans la limite du parallélisme, avis d'orientation en cours compris
   * (AO9). Hermes ou Ollama injoignable : ce qui en dépend attend, le reste passe.
   */
  private async startPending(now: () => Date, url: string): Promise<void> {
    let free = 0;
    const { settings, pending } = await this.queue.nextPending((s, running) => {
      free = freeSlots(s.concurrency, running + this.orientation.inProgress + this.questioning.inProgress);
      return free;
    });
    if (free === 0) return;
    const waiting: ({ createdAt: Date } & ({ request: PendingRequest } | { turn: PendingTurn }))[] = [
      ...pending.map((request) => ({ createdAt: request.createdAt, request })),
      ...(await this.questioning.pending(free)).map((turn) => ({ createdAt: turn.createdAt, turn })),
    ];
    waiting.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());

    const unreachable = { hermes: false, ollama: false };
    for (const next of waiting) {
      if (free === 0) return;
      const service = 'turn' in next ? 'ollama' : 'hermes';
      if (unreachable[service]) continue;
      const outcome = 'turn' in next ? await this.questioning.start(next.turn, settings, now) : await this.startRequest(next.request, settings, now, url);
      if (outcome === 'started') free -= 1;
      if (outcome === 'unreachable') unreachable[service] = true;
    }
  }

  /** Envoie une demande à Hermes ; `ended` : terminée sans occuper de place, `unreachable` : elle reste En attente (AS38). */
  private async startRequest(
    request: PendingRequest,
    settings: AssistantSettings,
    now: () => Date,
    url: string,
  ): Promise<'started' | 'ended' | 'unreachable'> {
    if (!isOfferedAssistantUsage(request.usage)) {
      // Impossible par construction : l'API ne crée que des demandes d'un usage proposé.
      this.logger.error(`demande ${request.id} : usage ${request.usage} non pris en charge`);
      return 'ended';
    }
    const model = await this.address.assistantModel();
    // Droits revérifiés, puis lecture avec l'identité de l'auteur (AS8, AS17).
    const readAt = now();
    const prepared = await this.prepareRunContent(request, request.usage, settings.maxDataTokens);
    if (prepared.kind === 'cancelled') {
      await this.cancel(url, request.id, null, prepared.reason);
      return 'ended';
    }
    if (prepared.kind === 'failed') {
      await this.queue.fail(request.id, prepared.reason);
      await releaseHermesWork(this.hermes, url, request.id, null);
      return 'ended';
    }
    const body = hermesRunRequest({ requestId: request.id, locale: request.locale, mode: request.mode, model, ...prepared.content });
    let runId: string;
    try {
      runId = await this.hermes.startRun(url, body, request.id);
    } catch (error) {
      if (error instanceof HermesRefusedError) {
        // Hermes refuse l'envoi : Échouée, la file continue (décision du 27.11.2026).
        this.logger.warn(`assistant : envoi refusé, ${error.message}`);
        this.availability.markReachable();
        await this.queue.fail(request.id, 'noAnswer');
        await releaseHermesWork(this.hermes, url, request.id, null);
        return 'ended';
      }
      if (!(error instanceof HermesUnreachableError)) throw error;
      this.logger.warn(`assistant injoignable : ${error.message}${tunnelHint(url)}`);
      this.availability.markUnreachable();
      return 'unreachable';
    }
    this.availability.markReachable();
    const started = await this.queue.markRunning(request.id, {
      readAt,
      // Empreintes de ce qui a été transmis, pour le signal de changement (AS19) ; aucune pour la question libre (AS11).
      readElements: prepared.elements,
      timeoutMinutes: applicableTimeoutMinutes(request.mode, settings),
      hermesRunId: runId,
      hermesUrl: url,
    });
    if (started) return 'started';
    // Annulée par l'auteur pendant l'envoi : le travail parti s'arrête (AS6).
    await releaseHermesWork(this.hermes, url, request.id, runId);
    return 'ended';
  }

  /**
   * Ce que porte le message, droits de l'auteur revérifiés (AS8) : les données lues,
   * sous le plafond (AS20), élément choisi encore présent (AS17) ; ou la question
   * libre, avec ce que l'auteur y a joint (AS42), ou sans rien lire de l'initiative (AS11).
   */
  private async prepareRunContent(
    request: PendingRequest,
    /** L'usage de la demande, déjà reconnu comme proposé. */
    usage: OfferedAssistantUsage,
    maxDataTokens: number,
  ): Promise<
    | { kind: 'ok'; content: HermesRunContent; elements: ReadElement[] | null }
    | { kind: 'cancelled'; reason: AssistantCancellationReason }
    | { kind: 'failed'; reason: Extract<AssistantFailureReason, 'dataTooLarge' | 'elementGone' | 'elementUnsuitable'> }
  > {
    // Toujours présente pour une question libre (contrainte de la migration 0040).
    const question = request.question ?? '';
    const { elementIds, initiativeSent } = request;
    if (readsData({ usage, elementIds, initiativeSent })) {
      const read = await this.data.read(request.authorId, request.initiativeId, { usage, elementIds, initiativeSent }, request.locale);
      if (read.outcome === 'elementGone' || read.outcome === 'elementUnsuitable') return { kind: 'failed', reason: read.outcome };
      if (read.outcome !== 'read') return { kind: 'cancelled', reason: read.outcome };
      if (exceedsDataLimit(read.text, maxDataTokens)) return { kind: 'failed', reason: 'dataTooLarge' };
      const content: HermesRunContent =
        usage === 'free_question'
          ? { usage, question, data: read.text, pages: read.references, initiativeSent }
          : isPageUsage(usage)
        ? { usage, data: read.text, pages: read.references, initiativeSent }
        : isActionUsage(usage)
          ? { usage, data: read.text, action: read.references[0] ?? '' }
          : isRequirementUsage(usage)
            ? // Toujours lue pour le brouillon Gherkin (gherkinDraftLanguage, AS29b).
              { usage, data: read.text, requirements: read.references, language: read.language! }
            : { usage, data: read.text };
      return { kind: 'ok', content, elements: read.elements };
    }
    const access = await this.queue.authorAccess(request.authorId, request.initiativeId);
    if (access !== 'ok') return { kind: 'cancelled', reason: access };
    // Seule une question libre sans rien de joint ne lit rien (readsData, AS11).
    return { kind: 'ok', content: { usage: 'free_question', question, data: null, pages: [], initiativeSent: false }, elements: null };
  }

  /** Échouée, sans nouvelle tentative (AS7) ; le travail s'arrête et la session Hermes est supprimée. */
  private async fail(request: RunningRequest, url: string | null, reason: AssistantFailureReason): Promise<void> {
    await this.queue.fail(request.id, reason);
    if (url) await releaseHermesWork(this.hermes, url, request.id, request.hermesRunId);
  }

  /** Annulée, sans avis (AS8) ; le travail s'arrête et la session Hermes est supprimée. */
  private async cancel(url: string, requestId: string, runId: string | null, reason: AssistantCancellationReason): Promise<void> {
    await this.queue.cancel(requestId, reason);
    await releaseHermesWork(this.hermes, url, requestId, runId);
  }
}
