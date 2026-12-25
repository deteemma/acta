import { Injectable } from '@nestjs/common';
import {
  type AnsweredTurn,
  type AssistantCancellationReason,
  type ConclusionDecider,
  isThemeNumber,
  type Locale,
  type QuestioningFailureReason,
  type QuestioningTurnKind,
  type SessionConclusion,
  type ThemeNumber,
  UNFINISHED_STATUSES,
} from '@app/shared';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { type AuthorAccess, authorAccess } from './assistant-context.service.js';

/** Tour ou conclusion En attente, à poser à l'assistant (AO38). */
export interface PendingTurn {
  id: string;
  kind: QuestioningTurnKind;
  initiativeId: string;
  authorId: string;
  theme: ThemeNumber;
  /** Langue d'ACTA de l'auteur au moment du tour (AO39). */
  locale: Locale;
  /** Tours déjà terminés de la séance, du premier au dernier. */
  history: AnsweredTurn[];
  createdAt: Date;
}

/** Passage En cours : ce qui est noté sur le tour (AO6, AO51). */
export interface TurnStart {
  readAt: Date;
  timeoutMinutes: number;
  guideVersion: string;
}

/**
 * File des tours de séance, vue du traitement de fond (AO40). Chaque passage de
 * statut ne vaut que pour un tour encore non terminé : il rend faux sinon.
 */
export interface QuestioningQueue {
  /** Tours En attente, du plus ancien au plus récent. */
  pending(limit: number): Promise<PendingTurn[]>;
  markRunning(turnId: string, start: TurnStart): Promise<boolean>;
  answer(turnId: string, questions: string[]): Promise<boolean>;
  /** Garde la conclusion et sa note, et conclut la séance (AO44, AO46) ; un tour où l'assistant décide de conclure devient la conclusion (AO36). */
  conclude(turnId: string, conclusion: SessionConclusion, decidedBy: ConclusionDecider): Promise<boolean>;
  fail(turnId: string, reason: QuestioningFailureReason): Promise<boolean>;
  cancel(turnId: string, reason: AssistantCancellationReason): Promise<boolean>;
  /** Tours En cours que personne ne suit plus, ACTA ayant été arrêté : échec « assistant indisponible » (AO5). */
  failOrphaned(followedTurnIds: readonly string[]): Promise<void>;
  /** Tours En attente que rien n'enverra plus, l'adresse d'Ollama ayant été retirée : même échec (décision du 25.12.2026). */
  failPending(): Promise<void>;
  /** Tous les tours En attente, avec leur auteur : ses droits se revérifient sans attendre leur départ (AO43). */
  pendingAuthors(): Promise<Pick<PendingTurn, 'id' | 'authorId' | 'initiativeId'>[]>;
  /** Droits de l'auteur, lus sous son identité (AO43). */
  authorAccess(authorId: string, initiativeId: string): Promise<AuthorAccess>;
}

/** Tours terminés d'une séance : l'historique que reçoit le tour suivant. */
async function history(tx: Tx, sessionId: string): Promise<AnsweredTurn[]> {
  const rows = await tx
    .selectFrom('questioning_turn')
    .select(['questions', 'answers'])
    .where('session_id', '=', sessionId)
    .where('status', '=', 'answered')
    .orderBy('number')
    .execute();
  return rows.map((row) => ({ questions: row.questions ?? [], answers: row.answers ?? [] }));
}

/** La file en base, par la transaction du traitement de fond (migration 0059). */
@Injectable()
export class DatabaseQuestioningQueue implements QuestioningQueue {
  constructor(private readonly database: DatabaseService) {}

  pending(limit: number): Promise<PendingTurn[]> {
    return this.database.asAssistantWorker(async (tx) => {
      const rows = await tx
        .selectFrom('questioning_turn as t')
        .innerJoin('questioning_session as s', 's.id', 't.session_id')
        .select(['t.id', 't.kind', 't.session_id', 't.initiative_id', 't.author_id', 't.locale', 't.created_at', 's.theme'])
        .where('t.status', '=', 'pending')
        .orderBy('t.created_at')
        .orderBy('t.id')
        .limit(limit)
        .execute();
      const turns: PendingTurn[] = [];
      for (const row of rows) {
        // Thème toujours de 1 à 8 (contrainte de la migration 0059).
        if (!isThemeNumber(row.theme)) continue;
        turns.push({
          id: row.id,
          kind: row.kind,
          initiativeId: row.initiative_id,
          authorId: row.author_id,
          theme: row.theme,
          locale: row.locale,
          history: await history(tx, row.session_id),
          createdAt: row.created_at,
        });
      }
      return turns;
    });
  }

  async markRunning(turnId: string, { readAt, timeoutMinutes, guideVersion }: TurnStart): Promise<boolean> {
    const result = await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('questioning_turn')
        .set({ status: 'running', read_at: readAt, timeout_minutes: timeoutMinutes, guide_version: guideVersion })
        .where('id', '=', turnId)
        .where('status', '=', 'pending')
        .executeTakeFirst(),
    );
    return result.numUpdatedRows > 0n;
  }

  async answer(turnId: string, questions: string[]): Promise<boolean> {
    const result = await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('questioning_turn')
        .set({ status: 'answered', questions: JSON.stringify(questions) })
        .where('id', '=', turnId)
        .where('status', '=', 'running')
        .executeTakeFirst(),
    );
    return result.numUpdatedRows > 0n;
  }

  conclude(turnId: string, { synthesis, proposals, note }: SessionConclusion, decidedBy: ConclusionDecider): Promise<boolean> {
    return this.database.asAssistantWorker(async (tx) => {
      // La séance d'abord, comme un abandon ou un effacement au même moment : l'un attend l'autre, sans interblocage.
      const open = await tx
        .selectFrom('questioning_session')
        .select('id')
        .where('id', '=', (eb) => eb.selectFrom('questioning_turn').select('session_id').where('id', '=', turnId))
        .where('status', '=', 'open')
        .forUpdate()
        .executeTakeFirst();
      if (!open) return false;
      const turn = await tx
        .updateTable('questioning_turn')
        .set({ status: 'answered', kind: 'conclusion', decided_by: decidedBy, synthesis, proposals: JSON.stringify(proposals) })
        .where('id', '=', turnId)
        .where('status', '=', 'running')
        .returning(['session_id', 'initiative_id', 'author_id'])
        .executeTakeFirst();
      if (!turn) return false;
      await tx.updateTable('questioning_session').set({ status: 'concluded' }).where('id', '=', turn.session_id).execute();
      if (note) await tx.insertInto('session_note').values({ ...turn, text: note }).execute();
      return true;
    });
  }

  async fail(turnId: string, reason: QuestioningFailureReason): Promise<boolean> {
    const result = await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('questioning_turn')
        .set({ status: 'failed', failure_reason: reason })
        .where('id', '=', turnId)
        .where('status', 'in', UNFINISHED_STATUSES)
        .executeTakeFirst(),
    );
    return result.numUpdatedRows > 0n;
  }

  async cancel(turnId: string, reason: AssistantCancellationReason): Promise<boolean> {
    const result = await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('questioning_turn')
        .set({ status: 'cancelled', cancellation_reason: reason })
        .where('id', '=', turnId)
        .where('status', 'in', UNFINISHED_STATUSES)
        .executeTakeFirst(),
    );
    return result.numUpdatedRows > 0n;
  }

  async failOrphaned(followedTurnIds: readonly string[]): Promise<void> {
    await this.database.asAssistantWorker((tx) =>
      tx
        .updateTable('questioning_turn')
        .set({ status: 'failed', failure_reason: 'unavailable' })
        .where('status', '=', 'running')
        .$if(followedTurnIds.length > 0, (query) => query.where('id', 'not in', [...followedTurnIds]))
        .execute(),
    );
  }

  async failPending(): Promise<void> {
    await this.database.asAssistantWorker((tx) =>
      tx.updateTable('questioning_turn').set({ status: 'failed', failure_reason: 'unavailable' }).where('status', '=', 'pending').execute(),
    );
  }

  pendingAuthors(): Promise<Pick<PendingTurn, 'id' | 'authorId' | 'initiativeId'>[]> {
    return this.database.asAssistantWorker((tx) =>
      tx
        .selectFrom('questioning_turn')
        .select(['id', 'author_id as authorId', 'initiative_id as initiativeId'])
        .where('status', '=', 'pending')
        .execute(),
    );
  }

  authorAccess(authorId: string, initiativeId: string): Promise<AuthorAccess> {
    return this.database.asUser(authorId, (tx) => authorAccess(tx, initiativeId, 'conductQuestioningSession'));
  }
}
