import { randomUUID } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import {
  applicableTimeoutMinutes,
  freeSlots,
  type Locale,
  type OrientationAdviceContent,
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
  /** Commence le passage de ce jour et met en file un avis par initiative, sauf pour celles qui en attendent déjà un (AO7). */
  startNight(night: string, initiativeIds: readonly string[]): Promise<void>;
  /**
   * Avis à lancer maintenant, avec son délai maximal (AO6) : le plus ancien de la
   * file, seulement si aucune demande d'un BA n'attend et s'il reste une place
   * dans le parallélisme, demandes En cours et avis en cours compris (AO9).
   */
  next(adviceInProgress: number): Promise<{ job: OrientationJob; timeoutMinutes: number } | null>;
  markRunning(jobId: string, start: { readAt: Date; timeoutMinutes: number }): Promise<void>;
  /** Garde l'avis à la place du précédent (AO16) et termine le travail. */
  succeed(job: OrientationJob, advice: NewOrientationAdvice): Promise<void>;
  /** Échec : le précédent avis reste (AO16). */
  fail(jobId: string, reason: OrientationFailureReason): Promise<void>;
  /** Retire de la file un avis devenu sans objet : initiative archivée entre-temps (AO7). */
  drop(jobId: string): Promise<void>;
  /** Avis en cours que personne ne suit plus, ACTA ayant été arrêté : échec « assistant indisponible » (AO5). */
  failAbandoned(followedJobIds: readonly string[]): Promise<void>;
}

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

  async startNight(night: string, initiativeIds: readonly string[]): Promise<void> {
    await this.database.asAssistantWorker(async (tx) => {
      await tx.insertInto('orientation_night').values({ night }).execute();
      // Une à une, dans l'ordre : c'est aussi l'ordre de la file.
      for (const initiativeId of initiativeIds) {
        await tx
          .insertInto('orientation_job')
          // clock_timestamp : now() vaudrait le même instant pour toute la transaction.
          .values({ initiative_id: initiativeId, night, created_at: sql<Date>`clock_timestamp()` })
          .onConflict((oc) => oc.doNothing())
          .execute();
      }
    });
  }

  next(adviceInProgress: number) {
    return this.database.asAssistantWorker(async (tx) => {
      const job = await tx
        .selectFrom('orientation_job')
        .select(['id', 'initiative_id'])
        .where('status', '=', 'pending')
        .orderBy('created_at')
        .orderBy('id')
        .limit(1)
        .executeTakeFirst();
      if (!job) return null;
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
      return { job: { id: job.id, initiativeId: job.initiative_id }, timeoutMinutes: applicableTimeoutMinutes('quick', settings) };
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

  async fail(jobId: string, reason: OrientationFailureReason): Promise<void> {
    await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('orientation_job')
        .set({ status: 'failed', failure_reason: reason, finished_at: new Date() })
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

  async failAbandoned(followedJobIds: readonly string[]): Promise<void> {
    await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('orientation_job')
        .set({ status: 'failed', failure_reason: 'unavailable', finished_at: new Date() })
        .where('status', '=', 'running')
        .$if(followedJobIds.length > 0, (query) => query.where('id', 'not in', [...followedJobIds]))
        .execute(),
    );
  }
}
