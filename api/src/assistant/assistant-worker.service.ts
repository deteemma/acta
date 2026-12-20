import { Inject, Injectable, Logger, type OnApplicationBootstrap, type OnApplicationShutdown } from '@nestjs/common';
import {
  type AssistantCancellationReason,
  type AssistantFailureReason,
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

/**
 * Intervalle entre deux passages : bien en deçà de l'heure au-delà de laquelle
 * Hermes oublie le résultat d'un travail (ADR-0022), et assez court pour qu'une
 * demande parte vite.
 */
const TICK_MS = 10_000;

/** Lecture des données avec les droits de l'auteur (AS17). */
export type AssistantReader = Pick<AssistantContextService, 'read'>;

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

  /** Demandes En attente, premier arrivé, premier servi, dans la limite du parallélisme (AS4), avis d'orientation en cours compris (AO9). */
  private async startPending(now: () => Date, url: string): Promise<void> {
    const { settings, pending } = await this.queue.nextPending((s, running) => freeSlots(s.concurrency, running + this.orientation.inProgress));
    if (pending.length === 0) return;
    const model = await this.address.assistantModel();

    for (const request of pending) {
      if (!isOfferedAssistantUsage(request.usage)) {
        // Impossible par construction : l'API ne crée que des demandes d'un usage proposé.
        this.logger.error(`demande ${request.id} : usage ${request.usage} non pris en charge`);
        continue;
      }
      // Droits revérifiés, puis lecture avec l'identité de l'auteur (AS8, AS17).
      const readAt = now();
      const prepared = await this.prepareRunContent(request, request.usage, settings.maxDataTokens);
      if (prepared.kind === 'cancelled') {
        await this.cancel(url, request.id, null, prepared.reason);
        continue;
      }
      if (prepared.kind === 'failed') {
        await this.queue.fail(request.id, prepared.reason);
        await releaseHermesWork(this.hermes, url, request.id, null);
        continue;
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
          continue;
        }
        if (!(error instanceof HermesUnreachableError)) throw error;
        // Hermes injoignable avant l'envoi : la demande reste En attente (AS38).
        this.logger.warn(`assistant injoignable : ${error.message}`);
        this.availability.markUnreachable();
        return;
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
      // Annulée par l'auteur pendant l'envoi : le travail parti s'arrête (AS6).
      if (!started) await releaseHermesWork(this.hermes, url, request.id, runId);
    }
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
