import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  isThemeNumber,
  NOT_CURRENT_TURN,
  type QuestioningSessionDto,
  type SendAnswers,
  type StartQuestioning,
  UNREAD_STATUSES,
} from '@app/shared';
import { sql } from 'kysely';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { isConstraintViolation, isUniqueViolation } from '../db/pg-errors.js';
import { refuseIfUnfinished, unfinishedRefusal } from './assistant-requests.service.js';

/**
 * Séance de questionnement de l'utilisateur courant (AO33 à AO40) : la RLS ne lui
 * montre que la sienne, sur une initiative dont il est membre. L'assistant répond
 * dans le traitement de fond (QuestioningWorker).
 */
@Injectable()
export class QuestioningSessionService {
  constructor(private readonly database: DatabaseService) {}

  /** Sa séance ouverte sur l'initiative, null s'il n'en a pas (AO34). */
  get(userId: string, initiativeId: string): Promise<QuestioningSessionDto | null> {
    return this.database.asUser(userId, (tx) => openSession(tx, userId, initiativeId));
  }

  /**
   * Lance une séance et met son premier tour en file ; rend celle déjà ouverte, sur
   * ce thème ou un autre (AO34). Avec une demande non terminée ailleurs, refus et
   * aucune séance créée (AS3, décision du 21.12.2026).
   */
  async start(userId: string, initiativeId: string, { theme, locale }: StartQuestioning): Promise<QuestioningSessionDto> {
    try {
      return await this.database.asUser(userId, async (tx) => {
        const open = await openSession(tx, userId, initiativeId);
        if (open) return open;
        await refuseIfUnfinished(tx);
        const { id } = await tx
          .insertInto('questioning_session')
          .values({ initiative_id: initiativeId, author_id: userId, theme })
          .returning('id')
          .executeTakeFirstOrThrow();
        await tx
          .insertInto('questioning_turn')
          .values({ session_id: id, initiative_id: initiativeId, author_id: userId, number: 1, locale })
          .execute();
        return (await openSession(tx, userId, initiativeId))!;
      });
    } catch (error) {
      // Lancée au même moment dans un autre onglet : c'est elle qui s'ouvre.
      const open = isConstraintViolation(error, 'questioning_session_one_open') ? await this.get(userId, initiativeId) : null;
      if (open) return open;
      throw await this.explain(userId, error);
    }
  }

  /**
   * Garde les réponses du BA au tour affiché et met le suivant en file (AO36), ou
   * rien des deux : une demande non terminée ailleurs les refuse ensemble (AO40).
   */
  async answer(userId: string, initiativeId: string, sessionId: string, { turn, answers, locale }: SendAnswers): Promise<QuestioningSessionDto> {
    try {
      return await this.database.asUser(userId, async (tx) => {
        const open = await openSession(tx, userId, initiativeId);
        if (open?.id !== sessionId) throw new NotFoundException();
        const current = open.turns.at(-1);
        if (current?.number !== turn || current.status !== 'answered' || current.answers) throw notCurrentTurn();
        if (answers.length !== current.questions?.length) throw new BadRequestException();
        await refuseIfUnfinished(tx);
        const answered = await tx
          .updateTable('questioning_turn')
          .set({ answers: JSON.stringify(answers) })
          .where('session_id', '=', sessionId)
          .where('number', '=', turn)
          .where('status', '=', 'answered')
          .where('answers', 'is', null)
          .executeTakeFirst();
        // Envoyées au même moment dans un autre onglet.
        if (answered.numUpdatedRows === 0n) throw notCurrentTurn();
        await tx
          .insertInto('questioning_turn')
          .values({ session_id: sessionId, initiative_id: initiativeId, author_id: userId, number: turn + 1, locale })
          .execute();
        return (await openSession(tx, userId, initiativeId))!;
      });
    } catch (error) {
      throw await this.explain(userId, error);
    }
  }

  /** Panneau ouvert : ses tours prêts ou échoués sont lus (AO40). Sans effet sur la séance d'un autre. */
  async open(userId: string, initiativeId: string, sessionId: string): Promise<void> {
    await this.database.asUser(userId, (tx) =>
      tx
        .updateTable('questioning_turn')
        .set({ opened_at: sql<Date>`now()` })
        .where('session_id', '=', sessionId)
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .where('status', 'in', [...UNREAD_STATUSES])
        .where('opened_at', 'is', null)
        .execute(),
    );
  }

  /** Deux envois au même moment : le second est refusé comme s'il était venu après (AS3). */
  private async explain(userId: string, error: unknown): Promise<unknown> {
    if (!isUniqueViolation(error)) return error;
    return (await this.database.asUser(userId, unfinishedRefusal)) ?? error;
  }
}

const notCurrentTurn = () => new ConflictException({ statusCode: 409, refusal: NOT_CURRENT_TURN });

async function openSession(tx: Tx, userId: string, initiativeId: string): Promise<QuestioningSessionDto | null> {
  const session = await tx
    .selectFrom('questioning_session')
    .select(['id', 'theme'])
    .where('initiative_id', '=', initiativeId)
    .where('author_id', '=', userId)
    .where('status', '=', 'open')
    .executeTakeFirst();
  // Thème toujours de 1 à 8 (contrainte de la migration 0059).
  if (!session || !isThemeNumber(session.theme)) return null;
  const turns = await tx
    .selectFrom('questioning_turn')
    .select(['number', 'status', 'questions', 'answers', 'failure_reason', 'cancellation_reason', 'opened_at'])
    .where('session_id', '=', session.id)
    .orderBy('created_at')
    .orderBy('number')
    .execute();
  return {
    id: session.id,
    initiativeId,
    theme: session.theme,
    turns: turns.map((turn) => ({
      number: turn.number,
      status: turn.status,
      questions: turn.questions,
      answers: turn.answers,
      failureReason: turn.failure_reason,
      cancellationReason: turn.cancellation_reason,
      openedAt: turn.opened_at?.toISOString() ?? null,
    })),
  };
}
