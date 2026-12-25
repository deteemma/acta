import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type ConcludedSessionDto,
  isThemeNumber,
  NOT_CURRENT_TURN,
  type QuestioningSessionDto,
  type QuestioningTurnKind,
  type SendAnswers,
  type StartQuestioning,
  UNREAD_STATUSES,
} from '@app/shared';
import { sql } from 'kysely';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { isConstraintViolation, isUniqueViolation } from '../db/pg-errors.js';
import { refuseIfUnfinished, unfinishedRefusal } from './assistant-requests.service.js';
import { rejectedInSession } from './rejected-proposals.service.js';
import { retainedInSession } from './retained-proposals.service.js';

/**
 * Séances de questionnement de l'utilisateur courant (AO33 à AO40, AO44, AO48) : la RLS ne lui
 * montre que les siennes, sur une initiative dont il est membre. L'assistant répond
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

  /** Une de ses séances, ouverte ou terminée (AO44) ; null si elle n'existe pas ou n'est pas la sienne. */
  getById(userId: string, initiativeId: string, sessionId: string): Promise<QuestioningSessionDto | null> {
    return this.database.asUser(userId, (tx) => readSession(tx, userId, initiativeId, { sessionId }));
  }

  /** Ses séances conclues sur l'initiative, de la plus récente à la plus ancienne (décision du 25.12.2026). */
  listConcluded(userId: string, initiativeId: string): Promise<ConcludedSessionDto[]> {
    return this.database.asUser(userId, async (tx) => {
      const rows = await tx
        .selectFrom('questioning_session as s')
        .innerJoin('questioning_turn as t', 't.session_id', 's.id')
        .select(['s.id', 's.theme', 't.finished_at'])
        .where('s.initiative_id', '=', initiativeId)
        .where('s.author_id', '=', userId)
        .where('s.status', '=', 'concluded')
        .where('t.kind', '=', 'conclusion')
        .where('t.status', '=', 'answered')
        .orderBy('t.finished_at', 'desc')
        .execute();
      return rows.flatMap(({ id, theme, finished_at }) =>
        isThemeNumber(theme) && finished_at ? [{ id, theme, concludedAt: finished_at.toISOString() }] : [],
      );
    });
  }

  /** « Effacer » sous la note : la note seule, définitivement (AO48). Sans effet sur celle d'un autre. */
  async eraseNote(userId: string, initiativeId: string, sessionId: string): Promise<void> {
    await this.database.asUser(userId, (tx) =>
      tx
        .deleteFrom('session_note')
        .where('session_id', '=', sessionId)
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .execute(),
    );
  }

  /**
   * Garde les réponses du BA au tour affiché et met la suite en file, le tour suivant
   * ou la conclusion (AO36), ou rien des deux : une demande non terminée ailleurs les
   * refuse ensemble (AO40).
   */
  async answer(
    userId: string,
    initiativeId: string,
    sessionId: string,
    { turn, answers, locale }: SendAnswers,
    next: QuestioningTurnKind,
  ): Promise<QuestioningSessionDto> {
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
          .values({
            session_id: sessionId,
            initiative_id: initiativeId,
            author_id: userId,
            number: turn + 1,
            locale,
            kind: next,
            ...(next === 'conclusion' && { decided_by: 'author' }),
          })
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

/** Note de la séance ; null si elle a été effacée, ou si l'assistant n'en a pas écrit. */
async function sessionNote(tx: Tx, sessionId: string): Promise<string | null> {
  const note = await tx.selectFrom('session_note').select('text').where('session_id', '=', sessionId).executeTakeFirst();
  return note?.text ?? null;
}

const notCurrentTurn = () => new ConflictException({ statusCode: 409, refusal: NOT_CURRENT_TURN });

const openSession = (tx: Tx, userId: string, initiativeId: string) => readSession(tx, userId, initiativeId, 'open');

/** La séance ouverte de l'utilisateur, ou une des siennes par son identifiant. */
async function readSession(
  tx: Tx,
  userId: string,
  initiativeId: string,
  which: 'open' | { sessionId: string },
): Promise<QuestioningSessionDto | null> {
  const session = await tx
    .selectFrom('questioning_session')
    .select(['id', 'theme', 'status'])
    .where('initiative_id', '=', initiativeId)
    .where('author_id', '=', userId)
    .$if(which === 'open', (query) => query.where('status', '=', 'open'))
    .$if(which !== 'open', (query) => query.where('id', '=', (which as { sessionId: string }).sessionId))
    .executeTakeFirst();
  // Thème toujours de 1 à 8 (contrainte de la migration 0059).
  if (!session || !isThemeNumber(session.theme)) return null;
  const turns = await tx
    .selectFrom('questioning_turn')
    .select(['kind', 'number', 'status', 'questions', 'answers', 'synthesis', 'proposals', 'failure_reason', 'cancellation_reason', 'opened_at'])
    .where('session_id', '=', session.id)
    .orderBy('created_at')
    .orderBy('number')
    .execute();
  const concluding = turns.find((turn) => turn.kind === 'conclusion' && turn.status === 'answered');
  return {
    id: session.id,
    initiativeId,
    theme: session.theme,
    status: session.status,
    conclusion:
      concluding?.synthesis != null && concluding.proposals
        ? {
            synthesis: concluding.synthesis,
            proposals: concluding.proposals,
            retained: await retainedInSession(tx, session.id),
            rejected: await rejectedInSession(tx, session.id),
            note: await sessionNote(tx, session.id),
          }
        : null,
    turns: turns.map((turn) => ({
      kind: turn.kind,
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
