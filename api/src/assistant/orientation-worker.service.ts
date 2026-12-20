import { Inject, Injectable, Logger } from '@nestjs/common';
import {
  nightToRun,
  type OrientationAdviceContent,
  type OrientationFailureReason,
  orientationRequest,
  parseOrientationAnswer,
} from '@app/shared';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';
import { AppConfig } from '../config/app-config.js';
import { OllamaClient, type OllamaPort, OllamaRefusedError, OllamaUnreachableError } from './ollama-client.service.js';
import { ORIENTATION_GUIDE } from './orientation-guide.js';
import { DatabaseOrientationQueue, type OrientationJob, type OrientationQueue } from './orientation-queue.service.js';
import { type OrientationReading, OrientationReadingService } from './orientation-reading.service.js';

/** Lecture des initiatives, comme un lecteur (AO11). */
export type OrientationReader = Pick<OrientationReadingService, 'changedInitiatives' | 'read'>;

/**
 * Avis d'orientation (AO7 à AO17, ADR-0034, ADR-0035) : commence le passage de
 * nuit à son heure, puis produit les avis en file, chacun par un appel direct à
 * Ollama. Appelé par AssistantWorker après les demandes des BA, qui passent
 * toujours avant (AO9). L'appel dure plusieurs minutes : le passage du traitement
 * de fond ne l'attend pas.
 */
@Injectable()
export class OrientationWorker {
  private readonly logger = new Logger(OrientationWorker.name);
  /** Avis en cours : travaux dont une réponse d'Ollama est attendue. */
  private readonly running = new Set<string>();

  constructor(
    @Inject(AppConfig) private readonly config: Pick<AppConfig, 'ollamaUrl' | 'nightlyTime'>,
    @Inject(InstallationSettingsService) private readonly address: Pick<InstallationSettingsService, 'assistantModel'>,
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
    await this.queue.failAbandoned([...this.running]);
    const night = nightToRun(now(), this.config.nightlyTime, await this.queue.lastNight());
    if (night) await this.queue.startNight(night, await this.data.changedInitiatives());
    for (let next = await this.queue.next(this.inProgress); next; next = await this.queue.next(this.inProgress)) {
      if (!(await this.start(url, next.job, next.timeoutMinutes, now))) return;
    }
  }

  /** Lit l'initiative et envoie l'appel ; faux si Ollama est injoignable : l'avis reste en file (AO5). */
  private async start(url: string, job: OrientationJob, timeoutMinutes: number, now: () => Date): Promise<boolean> {
    try {
      const model = await this.address.assistantModel();
      const contextLength = await this.ollama.contextLength(url, model);
      const readAt = now();
      const read = await this.data.read(job.initiativeId);
      if (!read) {
        await this.queue.drop(job.id);
        return true;
      }
      await this.queue.markRunning(job.id, { readAt, timeoutMinutes });
      this.running.add(job.id);
      void this.produce(url, job, { model, contextLength, readAt, read, timeoutMinutes });
      return true;
    } catch (error) {
      if (error instanceof OllamaUnreachableError) {
        this.logger.warn(`avis d'orientation en attente, Ollama injoignable : ${error.message}`);
        return false;
      }
      // Une initiative en défaut n'arrête pas les suivantes.
      await this.fail(job, error instanceof OllamaRefusedError ? 'noAnswer' : 'unavailable', error);
      return true;
    }
  }

  /** Attend la réponse, la vérifie et garde l'avis ; un échec laisse le précédent en place (AO16). */
  private async produce(
    url: string,
    job: OrientationJob,
    call: { model: string; contextLength: number | null; readAt: Date; read: OrientationReading; timeoutMinutes: number },
  ): Promise<void> {
    const { model, contextLength, readAt, read } = call;
    const signal = AbortSignal.timeout(call.timeoutMinutes * 60_000);
    try {
      const { messages, format } = orientationRequest({
        locale: read.locale,
        guide: ORIENTATION_GUIDE.text,
        data: read.text,
        reading: read.reading,
      });
      const answer = await this.ollama.chat(url, { model, messages, format, contextLength, signal });
      const content: OrientationAdviceContent | null = parseOrientationAnswer(answer, read.reading);
      if (!content) await this.fail(job, 'noAnswer', 'réponse inexploitable');
      else await this.queue.succeed(job, { readAt, locale: read.locale, guideVersion: ORIENTATION_GUIDE.version, content, elements: read.elements });
    } catch (error) {
      const reason = signal.aborted ? 'timeout' : error instanceof OllamaRefusedError ? 'noAnswer' : 'unavailable';
      await this.fail(job, reason, error).catch((e: unknown) => this.logger.error(`avis d'orientation ${job.id} : ${describe(e)}`));
    } finally {
      this.running.delete(job.id);
    }
  }

  /** Échec, journalisé sans rien de l'initiative ni de la réponse. */
  private async fail(job: OrientationJob, reason: OrientationFailureReason, cause: unknown): Promise<void> {
    this.logger.warn(`avis d'orientation ${job.id} échoué (${reason}) : ${describe(cause)}`);
    await this.queue.fail(job.id, reason);
  }
}

const describe = (error: unknown): string => (error instanceof Error ? error.message : String(error));
