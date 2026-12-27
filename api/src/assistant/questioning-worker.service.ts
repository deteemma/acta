import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  applicableTimeoutMinutes,
  type AssistantSettings,
  exceedsDataLimit,
  parseConclusion,
  parseTurnAnswer,
  questioningConclusionRequest,
  type QuestioningFailureReason,
  questioningTurnRequest,
  sessionGuideText,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { AppConfig } from '../config/app-config.js';
import { OllamaAvailability } from './assistant-availability.js';
import { QUESTIONING_GUIDE } from './assistant-guides.js';
import { type ChatRequest, directCallFailure, OllamaClient, type OllamaPort, OllamaUnreachableError } from './ollama-client.service.js';
import { DatabaseQuestioningQueue, type PendingTurn, type QuestioningQueue } from './questioning-queue.service.js';
import { type QuestioningData, QuestioningReadingService } from './questioning-reading.service.js';
import { tunnelHint } from './tunnel-hint.js';

/** Lecture des données avec les droits de l'auteur (AO37). */
export type QuestioningReader = Pick<QuestioningReadingService, 'read'>;

/**
 * Tours et conclusions des séances de questionnement (AO36 à AO40, AO44, ADR-0035), par appel
 * direct à Ollama, en mode Rapide. AssistantWorker choisit quand un tour passe,
 * dans la file commune avec les demandes ; l'appel dure plusieurs minutes, et le
 * passage du traitement de fond ne l'attend pas.
 */
@Injectable()
export class QuestioningWorker {
  private readonly logger = new Logger(QuestioningWorker.name);
  /** Tours dont une réponse d'Ollama est attendue, et de quoi arrêter leur appel. */
  private readonly running = new Map<string, AbortController>();

  constructor(
    @Inject(AppConfig) private readonly config: Pick<AppConfig, 'ollamaUrl'>,
    @Inject(InstallationSettingsService) private readonly address: Pick<InstallationSettingsService, 'assistantModel'>,
    @Inject(DatabaseQuestioningQueue) private readonly queue: QuestioningQueue,
    @Inject(QuestioningReadingService) private readonly data: QuestioningReader,
    @Inject(OllamaClient) private readonly ollama: OllamaPort,
    private readonly availability: OllamaAvailability,
  ) {}

  /** Tours en cours ; ils occupent une place du parallélisme des demandes (AO40). */
  get inProgress(): number {
    return this.running.size;
  }

  /**
   * Tours laissés En cours par un arrêt d'ACTA (AO5) ; sans adresse d'Ollama, ceux En
   * attente aussi : ils bloqueraient les demandes de leur auteur (décision du 25.12.2026).
   */
  async failOrphaned(): Promise<void> {
    await this.queue.failOrphaned([...this.running.keys()]);
    if (!this.config.ollamaUrl) await this.queue.failPending();
  }

  /**
   * Annule les tours En attente dont l'auteur a perdu ses droits (AO43), à chaque
   * passage : sinon, derrière une file pleine ou Ollama injoignable, ils resteraient
   * et bloqueraient ses autres demandes (AO40).
   */
  async cancelAccessLost(): Promise<void> {
    for (const turn of await this.queue.pendingAuthors()) {
      const access = await this.queue.authorAccess(turn.authorId, turn.initiativeId);
      if (access !== 'ok') await this.queue.cancel(turn.id, access);
    }
  }

  /** Arrête l'appel de tours que leur auteur vient d'annuler, déjà enregistrés comme tels (AO41, AO45) : le modèle est libéré. */
  stop(turnIds: readonly string[]): void {
    for (const id of turnIds) this.running.get(id)?.abort();
  }

  /** Tours En attente ; aucun sans adresse d'Ollama (AO4). */
  async pending(limit: number): Promise<PendingTurn[]> {
    return this.config.ollamaUrl ? this.queue.pending(limit) : [];
  }

  /**
   * Relit les données et envoie l'appel. `started` : le tour occupe une place ;
   * `ended` : il s'est terminé sans rien envoyer ; `unreachable` : Ollama ne répond
   * pas, le tour reste dans la file (AO5).
   */
  async start(turn: PendingTurn, settings: AssistantSettings, now: () => Date): Promise<'started' | 'ended' | 'unreachable'> {
    const url = this.config.ollamaUrl;
    if (!url) return 'unreachable';
    try {
      // Droits revérifiés d'abord : perdus, le tour est annulé même si Ollama ne répond pas (AO43).
      const readAt = now();
      const read = await this.data.read(turn.authorId, turn.initiativeId, turn.theme, turn.locale);
      if (read.outcome !== 'read') {
        await this.queue.cancel(turn.id, read.outcome);
        return 'ended';
      }
      if (exceedsDataLimit(read.text, settings.maxDataTokens)) {
        await this.queue.fail(turn.id, 'dataTooLarge');
        return 'ended';
      }
      const model = await this.address.assistantModel();
      const contextLength = await this.ollama.contextLength(url, model);
      this.availability.markReachable();
      const timeoutMinutes = applicableTimeoutMinutes('quick', settings);
      if (!(await this.queue.markRunning(turn.id, { readAt, timeoutMinutes, guideVersion: QUESTIONING_GUIDE.version }))) return 'ended';
      void this.produce(url, turn, { model, contextLength, read, timeoutMinutes });
      return 'started';
    } catch (error) {
      if (error instanceof OllamaUnreachableError) {
        this.logger.warn(`tour de séance en attente, Ollama injoignable : ${error.message}${tunnelHint(url)}`);
        this.availability.markUnreachable();
        return 'unreachable';
      }
      // Une initiative en défaut n'arrête pas la file.
      await this.fail(turn, directCallFailure(error), error);
      return 'ended';
    }
  }

  /**
   * Attend la réponse, revérifie les droits de l'auteur (AO43) et garde les questions
   * ou la conclusion. Si l'assistant décide de conclure (AO36), un second appel la
   * demande aussitôt, à la même place de la file et dans le même délai.
   */
  private async produce(
    url: string,
    turn: PendingTurn,
    call: { model: string; contextLength: number | null; read: QuestioningData; timeoutMinutes: number },
  ): Promise<void> {
    const { model, contextLength, read } = call;
    const stopped = new AbortController();
    this.running.set(turn.id, stopped);
    const timeout = AbortSignal.timeout(call.timeoutMinutes * 60_000);
    const signal = AbortSignal.any([timeout, stopped.signal]);
    const ask = ({ messages, format }: Pick<ChatRequest, 'messages' | 'format'>) =>
      this.ollama.chat(url, { model, messages, format, contextLength, signal });
    try {
      const conversation = {
        locale: turn.locale,
        guide: sessionGuideText(QUESTIONING_GUIDE, turn.theme),
        theme: turn.theme,
        data: read.text,
        notes: read.notes,
        history: turn.history,
      };
      const outcome = turn.kind === 'conclusion' ? 'conclude' : parseTurnAnswer(await ask(questioningTurnRequest(conversation)));
      const conclusion =
        outcome === 'conclude'
          ? parseConclusion(
              await ask(questioningConclusionRequest({ ...conversation, excluded: read.excluded, reading: read.reading })),
              read.reading,
            )
          : null;
      const access = await this.queue.authorAccess(turn.authorId, turn.initiativeId);
      if (access !== 'ok') await this.queue.cancel(turn.id, access);
      else if (conclusion) await this.queue.conclude(turn.id, conclusion, turn.kind === 'conclusion' ? 'author' : 'assistant');
      else if (outcome && outcome !== 'conclude') await this.queue.answer(turn.id, outcome);
      else await this.fail(turn, 'noAnswer', 'réponse inexploitable');
    } catch (error) {
      // Arrêté par son auteur : le tour est déjà annulé, ou effacé avec sa séance.
      if (stopped.signal.aborted) return;
      await this.fail(turn, directCallFailure(error, timeout), error).catch((e: unknown) =>
        this.logger.error(`tour de séance ${turn.id} : ${describe(e)}`),
      );
    } finally {
      this.running.delete(turn.id);
    }
  }

  /** Échec, sans nouvelle tentative (AO42), journalisé sans rien de la séance ni de l'initiative. */
  private async fail(turn: PendingTurn, reason: QuestioningFailureReason, cause: unknown): Promise<void> {
    this.logger.warn(`tour de séance ${turn.id} échoué (${reason}) : ${describe(cause)}`);
    await this.queue.fail(turn.id, reason);
  }
}

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error));
