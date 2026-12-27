import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  adviceGuideText,
  exceedsDataLimit,
  nightToRun,
  type OrientationAdviceContent,
  orientationAdviceEnabled,
  type OrientationFailureReason,
  orientationRequest,
  orientationRetryAt,
  parseOrientationAnswer,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { AppConfig } from '../config/app-config.js';
import { ORIENTATION_GUIDE } from './assistant-guides.js';
import { directCallFailure, OllamaClient, type OllamaPort, OllamaUnreachableError } from './ollama-client.service.js';
import { DatabaseOrientationQueue, type OrientationJob, type OrientationLimits, type OrientationQueue } from './orientation-queue.service.js';
import { type OrientationReading, OrientationReadingService } from './orientation-reading.service.js';
import { tunnelHint } from './tunnel-hint.js';

/** Lecture des initiatives, comme un lecteur (AO11). */
export type OrientationReader = Pick<OrientationReadingService, 'changedInitiatives' | 'read'>;

/**
 * Avis d'orientation (AO5 à AO17, ADR-0034, ADR-0035) : commence le passage de
 * nuit à son heure, puis produit les avis en file, chacun par un appel direct à
 * Ollama, avec ses relances (AO10). Appelé par AssistantWorker après les demandes
 * des BA, qui passent toujours avant (AO9). L'appel dure plusieurs minutes : le
 * passage du traitement de fond ne l'attend pas.
 */
@Injectable()
export class OrientationWorker {
  private readonly logger = new Logger(OrientationWorker.name);
  /** Avis en cours : travaux dont une réponse d'Ollama est attendue. */
  private readonly running = new Set<string>();

  constructor(
    @Inject(AppConfig) private readonly config: Pick<AppConfig, 'ollamaUrl'>,
    @Inject(InstallationSettingsService)
    private readonly settings: Pick<InstallationSettingsService, 'assistantModel' | 'nightlyTime' | 'attemptPolicy'>,
    @Inject(DatabaseOrientationQueue) private readonly queue: OrientationQueue,
    @Inject(OrientationReadingService) private readonly data: OrientationReader,
    @Inject(OllamaClient) private readonly ollama: OllamaPort,
  ) {}

  /** Avis en cours ; ils occupent une place du parallélisme des demandes (AO9). */
  get inProgress(): number {
    return this.running.size;
  }

  /** Un passage, l'assistant étant installé ; rien sans adresse d'Ollama (AO4). */
  async tick(now: () => Date = () => new Date()): Promise<void> {
    const url = this.config.ollamaUrl;
    if (!url) return;
    // ACTA arrêté pendant un avis : tentative échouée, « assistant indisponible » (AO5).
    for (const job of await this.queue.abandoned([...this.running])) await this.fail(job, 'unavailable', 'ACTA arrêté pendant l’avis', now);
    // Réglages relus à chaque fois : une modification vaut dès le passage suivant, sans redémarrage (AO53).
    const night = nightToRun(now(), await this.settings.nightlyTime(), await this.queue.lastNight());
    if (night) {
      // Les tentatives du début du passage valent pour ses relances (AO53) ; à 0, aucun avis (AO10).
      const policy = await this.settings.attemptPolicy();
      await this.queue.startNight(night, orientationAdviceEnabled(policy.attempts) ? await this.data.changedInitiatives() : [], policy);
    }
    for (let next = await this.queue.next(this.inProgress, now()); next; next = await this.queue.next(this.inProgress, now())) {
      if (!(await this.start(url, next.job, next.limits, now))) return;
    }
  }

  /** Lit l'initiative et envoie l'appel ; faux si Ollama est injoignable : l'avis reste en file, sans consommer de tentative (AO5). */
  private async start(url: string, job: OrientationJob, limits: OrientationLimits, now: () => Date): Promise<boolean> {
    try {
      const model = await this.settings.assistantModel();
      const contextLength = await this.ollama.contextLength(url, model);
      const readAt = now();
      const read = await this.data.read(job.initiativeId);
      if (!read) {
        await this.queue.drop(job.id);
        return true;
      }
      // Plafond pris au début du traitement (AO6).
      if (exceedsDataLimit(read.text, limits.maxDataTokens)) {
        await this.fail(job, 'dataTooLarge', 'données au-delà du plafond', now);
        return true;
      }
      await this.queue.markRunning(job.id, { readAt, timeoutMinutes: limits.timeoutMinutes });
      this.running.add(job.id);
      void this.produce(url, job, { model, contextLength, readAt, read, limits }, now);
      return true;
    } catch (error) {
      if (error instanceof OllamaUnreachableError) {
        this.logger.warn(`avis d'orientation en attente, Ollama injoignable : ${error.message}${tunnelHint(url)}`);
        return false;
      }
      // Une initiative en défaut n'arrête pas les suivantes.
      await this.fail(job, directCallFailure(error), error, now);
      return true;
    }
  }

  /** Attend la réponse, la vérifie et garde l'avis ; un échec laisse le précédent en place (AO16). */
  private async produce(
    url: string,
    job: OrientationJob,
    call: { model: string; contextLength: number | null; readAt: Date; read: OrientationReading; limits: OrientationLimits },
    now: () => Date,
  ): Promise<void> {
    const { model, contextLength, readAt, read } = call;
    const signal = AbortSignal.timeout(call.limits.timeoutMinutes * 60_000);
    try {
      const { messages, format } = orientationRequest({
        locale: read.locale,
        guide: adviceGuideText(ORIENTATION_GUIDE),
        data: read.text,
        reading: read.reading,
        rejected: read.rejected,
      });
      const answer = await this.ollama.chat(url, { model, messages, format, contextLength, signal });
      const content: OrientationAdviceContent | null = parseOrientationAnswer(answer, read.reading);
      if (!content) await this.fail(job, 'noAnswer', 'réponse vide ou inexploitable', now);
      else await this.queue.succeed(job, { readAt, locale: read.locale, guideVersion: ORIENTATION_GUIDE.version, content, elements: read.elements });
    } catch (error) {
      await this.fail(job, directCallFailure(error, signal), error, now).catch((e: unknown) =>
        this.logger.error(`avis d'orientation ${job.id} : ${describe(e)}`),
      );
    } finally {
      this.running.delete(job.id);
    }
  }

  /** Tentative échouée, journalisée sans rien de l'initiative ni de la réponse ; relance s'il en reste (AO10). */
  private async fail(job: OrientationJob, reason: OrientationFailureReason, cause: unknown, now: () => Date): Promise<void> {
    const failedAttempts = job.failedAttempts + 1;
    const retryAt = orientationRetryAt(job.policy, failedAttempts, now());
    const outcome = retryAt ? `relance à ${retryAt.toISOString()}` : 'dernière tentative';
    this.logger.warn(`avis d'orientation ${job.id}, tentative ${failedAttempts}/${job.policy.attempts} échouée (${reason}, ${outcome}) : ${describe(cause)}`);
    await this.queue.fail(job.id, reason, retryAt);
  }
}

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error));
