import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  applicableTimeoutMinutes,
  type AssistantSettings,
  exceedsDataLimit,
  parseTurnAnswer,
  type QuestioningFailureReason,
  questioningTurnRequest,
  sessionGuideText,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { AppConfig } from '../config/app-config.js';
import { directCallFailure, OllamaClient, type OllamaPort, OllamaUnreachableError } from './ollama-client.service.js';
import { QUESTIONING_GUIDE } from './questioning-guide.js';
import { DatabaseQuestioningQueue, type PendingTurn, type QuestioningQueue } from './questioning-queue.service.js';
import { QuestioningReadingService } from './questioning-reading.service.js';

/** Lecture des données avec les droits de l'auteur (AO37). */
export type QuestioningReader = Pick<QuestioningReadingService, 'read'>;

/**
 * Tours des séances de questionnement (AO36 à AO40, ADR-0035), chacun par un appel
 * direct à Ollama, en mode Rapide. AssistantWorker choisit quand un tour passe,
 * dans la file commune avec les demandes ; l'appel dure plusieurs minutes, et le
 * passage du traitement de fond ne l'attend pas.
 */
@Injectable()
export class QuestioningWorker {
  private readonly logger = new Logger(QuestioningWorker.name);
  /** Tours dont une réponse d'Ollama est attendue. */
  private readonly running = new Set<string>();

  constructor(
    @Inject(AppConfig) private readonly config: Pick<AppConfig, 'ollamaUrl'>,
    @Inject(InstallationSettingsService) private readonly address: Pick<InstallationSettingsService, 'assistantModel'>,
    @Inject(DatabaseQuestioningQueue) private readonly queue: QuestioningQueue,
    @Inject(QuestioningReadingService) private readonly data: QuestioningReader,
    @Inject(OllamaClient) private readonly ollama: OllamaPort,
  ) {}

  /** Tours en cours ; ils occupent une place du parallélisme des demandes (AO40). */
  get inProgress(): number {
    return this.running.size;
  }

  /** Tours laissés En cours par un arrêt d'ACTA (AO5). */
  failAbandoned(): Promise<void> {
    return this.queue.failAbandoned([...this.running]);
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
      const model = await this.address.assistantModel();
      const contextLength = await this.ollama.contextLength(url, model);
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
      const timeoutMinutes = applicableTimeoutMinutes('quick', settings);
      if (!(await this.queue.markRunning(turn.id, { readAt, timeoutMinutes, guideVersion: QUESTIONING_GUIDE.version }))) return 'ended';
      this.running.add(turn.id);
      void this.produce(url, turn, { model, contextLength, data: read.text, timeoutMinutes });
      return 'started';
    } catch (error) {
      if (error instanceof OllamaUnreachableError) {
        this.logger.warn(`tour de séance en attente, Ollama injoignable : ${error.message}`);
        return 'unreachable';
      }
      // Une initiative en défaut n'arrête pas la file.
      await this.fail(turn, directCallFailure(error), error);
      return 'ended';
    }
  }

  /** Attend la réponse, revérifie les droits de l'auteur (AO43) et garde les questions. */
  private async produce(
    url: string,
    turn: PendingTurn,
    call: { model: string; contextLength: number | null; data: string; timeoutMinutes: number },
  ): Promise<void> {
    const { model, contextLength, data } = call;
    const signal = AbortSignal.timeout(call.timeoutMinutes * 60_000);
    try {
      const { messages, format } = questioningTurnRequest({
        locale: turn.locale,
        guide: sessionGuideText(QUESTIONING_GUIDE, turn.theme),
        theme: turn.theme,
        data,
        history: turn.history,
      });
      const questions = parseTurnAnswer(await this.ollama.chat(url, { model, messages, format, contextLength, signal }));
      const access = await this.queue.authorAccess(turn.authorId, turn.initiativeId);
      if (access !== 'ok') await this.queue.cancel(turn.id, access);
      else if (!questions) await this.fail(turn, 'noAnswer', 'réponse inexploitable');
      else await this.queue.answer(turn.id, questions);
    } catch (error) {
      await this.fail(turn, directCallFailure(error, signal), error).catch((e: unknown) =>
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
