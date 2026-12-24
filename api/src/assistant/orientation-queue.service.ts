import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  applicableTimeoutMinutes,
  freeSlots,
  type Locale,
  type OrientationAdviceContent,
  type OrientationAttemptPolicy,
  type OrientationFailureReason,
  type ReadElement,
} from '@app/shared';
import { sql } from 'kysely';
import { DatabaseService } from '../db/database.service.js';
import { loadAssistantSettings } from './assistant-requests.service.js';

/** Avis d'orientation à produire, en file (AO7). */
export interface OrientationJob {
  id: string;
  initiativeId: string;
  /** Tentatives déjà échouées (AO10). */
  failedAttempts: number;
  /** Tentatives et délai fixés au début du passage (AO53). */
  policy: OrientationAttemptPolicy;
}

/** Limites d'une tentative, celles en vigueur à son début (AO6). */
export interface OrientationLimits {
  timeoutMinutes: number;
  maxDataTokens: number;
}

/** Avis réussi, tel qu'ACTA le garde (AO16). */
export interface NewOrientationAdvice {
  readAt: Date;
  /** Langue de rédaction (AO14) : celle des données comparées ensuite (AO8). */
  locale: Locale;
  guideVersion: string;
  content: OrientationAdviceContent;
  /** Empreintes des éléments lus, pour savoir si l'initiative a changé (AO8, AO19). */
  elements: ReadElement[];
}

/** File des avis d'orientation, vue du traitement de fond. */
export interface OrientationQueue {
  /** Jour du dernier passage de nuit commencé (AAAA-MM-JJ) ; null avant le premier. */
  lastNight(): Promise<string | null>;
  /**
   * Commence le passage de ce jour et met en file un avis par initiative, sauf
   * pour celles qui en attendent déjà un (AO7), avec les tentatives du moment (AO53).
   */
  startNight(night: string, initiativeIds: readonly string[], policy: OrientationAttemptPolicy): Promise<void>;
  /**
   * Avis à lancer maintenant, avec ses limites (AO6) : le premier de la file dont
   * le tour est venu (une relance compte à partir de son heure, AO10), seulement
   * si aucune demande d'un BA n'attend et s'il reste une place dans le
   * parallélisme, demandes En cours et avis en cours compris (AO9).
   */
  next(adviceInProgress: number, now: Date): Promise<{ job: OrientationJob; limits: OrientationLimits } | null>;
  markRunning(jobId: string, start: { readAt: Date; timeoutMinutes: number }): Promise<void>;
  /** Garde l'avis à la place du précédent (AO16) et termine le travail. */
  succeed(job: OrientationJob, advice: NewOrientationAdvice): Promise<void>;
  /** Tentative échouée : relancée à `retryAt`, sinon l'avis échoue ; le précédent avis reste (AO10, AO16). */
  fail(jobId: string, reason: OrientationFailureReason, retryAt: Date | null): Promise<void>;
  /** Retire de la file un avis devenu sans objet : initiative archivée entre-temps (AO7). */
  drop(jobId: string): Promise<void>;
  /** Avis en cours que personne ne suit plus, ACTA ayant été arrêté (AO5). */
  abandoned(followedJobIds: readonly string[]): Promise<OrientationJob[]>;
}

const jobColumns = ['id', 'initiative_id', 'failed_attempts', 'attempts', 'retry_delay_minutes'] as const;
const toJob = (row: { id: string; initiative_id: string; failed_attempts: number; attempts: number; retry_delay_minutes: number }): OrientationJob => ({
  id: row.id,
  initiativeId: row.initiative_id,
  failedAttempts: row.failed_attempts,
  policy: { attempts: row.attempts, retryDelayMinutes: row.retry_delay_minutes },
});

/** La file en base, par la transaction du traitement de fond (migration 0058). */
@Injectable()
export class DatabaseOrientationQueue implements OrientationQueue {
  constructor(private readonly database: DatabaseService) {}

  lastNight(): Promise<string | null> {
    return this.database.asAssistantWorker(async (tx) => {
      const row = await tx
        .selectFrom('orientation_night')
        .select(sql<string | null>`max(night)::text`.as('night'))
        .executeTakeFirstOrThrow();
      return row.night;
    });
  }

  async startNight(night: string, initiativeIds: readonly string[], policy: OrientationAttemptPolicy): Promise<void> {
    await this.database.asAssistantWorker(async (tx) => {
      await tx.insertInto('orientation_night').values({ night }).execute();
      // Une à une, dans l'ordre : c'est aussi l'ordre de la file.
      for (const initiativeId of initiativeIds) {
        await tx
          .insertInto('orientation_job')
          .values({
            initiative_id: initiativeId,
            night,
            // clock_timestamp : now() vaudrait le même instant pour toute la transaction.
            created_at: sql<Date>`clock_timestamp()`,
            attempts: policy.attempts,
            retry_delay_minutes: policy.retryDelayMinutes,
          })
          .onConflict((oc) => oc.doNothing())
          .execute();
      }
    });
  }

  next(adviceInProgress: number, now: Date) {
    return this.database.asAssistantWorker(async (tx) => {
      // Une relance prend sa place dans la file à son heure (AO10).
      const due = sql<Date>`coalesce(retry_at, created_at)`;
      const row = await tx
        .selectFrom('orientation_job')
        .select(jobColumns)
        .where('status', '=', 'pending')
        .where(due, '<=', now)
        .orderBy(due)
        .orderBy('id')
        .limit(1)
        .executeTakeFirst();
      if (!row) return null;
      // Demandes des BA, tours de séance compris (AO9, AO40).
      const waiting = { pending: 0, running: 0 };
      for (const table of ['assistant_request', 'questioning_turn'] as const) {
        const counts = await tx
          .selectFrom(table)
          .select((eb) => [
            eb.fn.countAll<string>().filterWhere('status', '=', 'pending').as('pending'),
            eb.fn.countAll<string>().filterWhere('status', '=', 'running').as('running'),
          ])
          .executeTakeFirstOrThrow();
        waiting.pending += Number(counts.pending);
        waiting.running += Number(counts.running);
      }
      const settings = await loadAssistantSettings(tx);
      if (waiting.pending > 0 || freeSlots(settings.concurrency, waiting.running + adviceInProgress) === 0) return null;
      // Toujours en mode Rapide (AO2, AO6).
      const limits = { timeoutMinutes: applicableTimeoutMinutes('quick', settings), maxDataTokens: settings.maxDataTokens };
      return { job: toJob(row), limits };
    });
  }

  async markRunning(jobId: string, { readAt, timeoutMinutes }: { readAt: Date; timeoutMinutes: number }): Promise<void> {
    await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('orientation_job')
        .set({ status: 'running', read_at: readAt, timeout_minutes: timeoutMinutes })
        .where('id', '=', jobId)
        .execute(),
    );
  }

  async succeed(job: OrientationJob, { readAt, locale, guideVersion, content, elements }: NewOrientationAdvice): Promise<void> {
    await this.database.asAssistantWorker(async (tx) => {
      const ended = await tx
        .updateTable('orientation_job')
        .set({ status: 'succeeded', finished_at: new Date() })
        .where('id', '=', job.id)
        .where('status', '=', 'running')
        .executeTakeFirst();
      // Initiative supprimée entre-temps : son travail l'est aussi, rien à garder.
      if (ended.numUpdatedRows === 0n) return;
      const advice = {
        read_at: readAt,
        locale,
        guide_version: guideVersion,
        situation: content.situation,
        theme: content.theme,
        theme_reason: content.themeReason,
        to_do: JSON.stringify(content.toDo),
        proposals: JSON.stringify(content.proposals),
        read_elements: JSON.stringify(elements),
      };
      // Nouvel identifiant à chaque avis : les propositions retenues du précédent
      // ne marquent pas celles du nouveau (AO26, AO30).
      await tx
        .insertInto('orientation_advice')
        .values({ initiative_id: job.initiativeId, ...advice })
        .onConflict((oc) => oc.column('initiative_id').doUpdateSet({ ...advice, id: randomUUID() }))
        .execute();
    });
  }

  async fail(jobId: string, reason: OrientationFailureReason, retryAt: Date | null): Promise<void> {
    const failedAttempts = sql<number>`failed_attempts + 1`;
    await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('orientation_job')
        .set(
          retryAt
            ? { status: 'pending', failed_attempts: failedAttempts, retry_at: retryAt, read_at: null, timeout_minutes: null }
            : { status: 'failed', failed_attempts: failedAttempts, failure_reason: reason, finished_at: new Date() },
        )
        .where('id', '=', jobId)
        .where('status', 'in', ['pending', 'running'])
        .execute(),
    );
  }

  async drop(jobId: string): Promise<void> {
    await this.database.asAssistantWorker((tx) =>
      tx.deleteFrom('orientation_job').where('id', '=', jobId).where('status', '=', 'pending').execute(),
    );
  }

  async abandoned(followedJobIds: readonly string[]): Promise<OrientationJob[]> {
    const rows = await this.database.asAssistantWorker((tx) =>
      tx
        .selectFrom('orientation_job')
        .select(jobColumns)
        .where('status', '=', 'running')
        .$if(followedJobIds.length > 0, (query) => query.where('id', 'not in', [...followedJobIds]))
        .execute(),
    );
    return rows.map(toJob);
  }
}
