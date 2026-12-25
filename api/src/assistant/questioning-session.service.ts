import { BadRequestException, ConflictException, Injectable, NotFoundException } from '@nestjs/common';
import {
  type EndedSessionDto,
  isThemeNumber,
  type Locale,
  NOT_CURRENT_TURN,
  type QuestioningSessionDto,
  questioningStep,
  type QuestioningTurnKind,
  type ResendTurn,
  type SendAnswers,
  showsAssistantUnavailable,
  type StartQuestioning,
  UNFINISHED_STATUSES,
  UNREAD_STATUSES,
} from '@app/shared';
import { sql } from 'kysely';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { isConstraintViolation, isUniqueViolation } from '../db/pg-errors.js';
import { OllamaAvailability } from './assistant-availability.js';
import { authorAccess } from './assistant-context.service.js';
import { refuseIfUnfinished, unfinishedRefusal } from './assistant-requests.service.js';
import { QuestioningWorker } from './questioning-worker.service.js';
import { rejectedInSession } from './rejected-proposals.service.js';
import { retainedInSession } from './retained-proposals.service.js';

/**
 * Séances de questionnement de l'utilisateur courant (AO33 à AO45, AO48) : la RLS ne lui
 * montre que les siennes, sur une initiative dont il est membre. L'assistant répond
 * dans le traitement de fond (QuestioningWorker).
 */
@Injectable()
export class QuestioningSessionService {
  constructor(
    private readonly database: DatabaseService,
    private readonly availability: OllamaAvailability,
    private readonly worker: QuestioningWorker,
  ) {}

  /** Sa séance ouverte sur l'initiative, null s'il n'en a pas (AO34). */
  get(userId: string, initiativeId: string): Promise<QuestioningSessionDto | null> {
    return this.database.asUser(userId, (tx) => this.openSession(tx, userId, initiativeId));
  }

  /**
   * Lance une séance et met son premier tour en file ; rend celle déjà ouverte, sur
   * ce thème ou un autre (AO34). Avec une demande non terminée ailleurs, refus et
   * aucune séance créée (AS3, décision du 21.12.2026).
   */
  async start(userId: string, initiativeId: string, { theme, locale }: StartQuestioning): Promise<QuestioningSessionDto> {
    try {
      return await this.database.asUser(userId, async (tx) => {
        const open = await this.openSession(tx, userId, initiativeId);
        if (open) return open;
        const { id } = await tx
          .insertInto('questioning_session')
          .values({ initiative_id: initiativeId, author_id: userId, theme })
          .returning('id')
          .executeTakeFirstOrThrow();
        // Refusé, il emporte la séance : la transaction est annulée.
        return this.queueTurn(tx, { userId, initiativeId, sessionId: id }, { number: 1, kind: 'turn', locale });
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
    return this.database.asUser(userId, (tx) => this.read(tx, userId, initiativeId, { sessionId }));
  }

  /** Ses séances conclues ou abandonnées sur l'initiative, de la plus récente à la plus ancienne (décisions du 25.12.2026). */
  listEnded(userId: string, initiativeId: string): Promise<EndedSessionDto[]> {
    return this.database.asUser(userId, async (tx) => {
      const rows = await tx
        .selectFrom('questioning_session')
        .select(['id', 'theme', 'status', 'ended_at'])
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .where('status', '<>', 'open')
        .orderBy('ended_at', 'desc')
        .execute();
      return rows.flatMap(({ id, theme, status, ended_at }) =>
        isThemeNumber(theme) && status !== 'open' && ended_at ? [{ id, theme, status, endedAt: ended_at.toISOString() }] : [],
      );
    });
  }

  /**
   * « Abandonner la séance » (AO41) : terminée sans conclusion ni note, son tour non
   * terminé annulé et l'appel arrêté. Une séance déjà terminée ne change pas : sa
   * conclusion vient peut-être d'arriver.
   */
  async abandon(userId: string, initiativeId: string, sessionId: string): Promise<void> {
    const key = { userId, initiativeId, sessionId };
    const cancelled = await this.database.asUser(userId, async (tx) => {
      if (!(await lockOpen(tx, key))) {
        if (!(await this.read(tx, userId, initiativeId, { sessionId }))) throw new NotFoundException();
        return [];
      }
      const turnIds = await cancelUnfinished(tx, sessionId);
      await tx.updateTable('questioning_session').set({ status: 'abandoned' }).where('id', '=', sessionId).execute();
      return turnIds;
    });
    this.worker.stop(cancelled);
  }

  /**
   * « Effacer la séance », définitivement : ses tours, sa conclusion, sa note et ses
   * propositions écartées (AO32, AO45, AO48) ; un tour non terminé est d'abord
   * annulé. Les éléments retenus restent.
   */
  async erase(userId: string, initiativeId: string, sessionId: string): Promise<void> {
    const key = { userId, initiativeId, sessionId };
    const cancelled = await this.database.asUser(userId, async (tx) => {
      const turnIds = (await lockOpen(tx, key)) ? await cancelUnfinished(tx, sessionId) : [];
      const erased = await tx
        .deleteFrom('questioning_session')
        .where((eb) => eb.and(ownSession(key)))
        .executeTakeFirst();
      if (erased.numDeletedRows === 0n) throw new NotFoundException();
      return turnIds;
    });
    this.worker.stop(cancelled);
  }

  /**
   * « Renvoyer » (AO42) : le tour échoué, ou annulé quand son auteur avait perdu ses
   * droits (AO43), repart dans la file avec les mêmes réponses, déjà gardées ; ou la
   * conclusion est redemandée. Il garde son numéro : l'échec ne compte pas dans les 5 tours.
   * Avec `conclude`, la conclusion prend la place du tour arrêté (AO36).
   */
  async resend(userId: string, initiativeId: string, sessionId: string, { locale, conclude }: ResendTurn): Promise<QuestioningSessionDto> {
    const key = { userId, initiativeId, sessionId };
    try {
      return await this.database.asUser(userId, async (tx) => {
        const { turns } = await this.requireOpen(tx, key);
        const stopped = turns.at(-1);
        if (!stopped || questioningStep(turns) !== 'stopped') throw notCurrentTurn();
        return this.queueTurn(tx, key, { number: stopped.number, kind: conclude ? 'conclusion' : stopped.kind, locale });
      });
    } catch (error) {
      throw await this.explain(userId, error);
    }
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
    const key = { userId, initiativeId, sessionId };
    try {
      return await this.database.asUser(userId, async (tx) => {
        const { turns } = await this.requireOpen(tx, key);
        const current = turns.at(-1);
        if (current?.number !== turn || current.status !== 'answered' || current.answers) throw notCurrentTurn();
        if (answers.length !== current.questions?.length) throw new BadRequestException();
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
        return this.queueTurn(tx, key, { number: turn + 1, kind: next, locale });
      });
    } catch (error) {
      throw await this.explain(userId, error);
    }
  }

  /** Sa séance ouverte, verrouillée : un abandon ou un effacement au même moment attend, ou est déjà fait. */
  private async requireOpen(tx: Tx, key: SessionKey): Promise<QuestioningSessionDto> {
    const open = (await lockOpen(tx, key)) ? await this.openSession(tx, key.userId, key.initiativeId) : null;
    if (!open) throw new NotFoundException();
    return open;
  }

  /** Met en file un tour ou la conclusion demandée par le BA ; refusé avec une demande non terminée ailleurs (AO40). */
  private async queueTurn(
    tx: Tx,
    key: SessionKey,
    { number, kind, locale }: { number: number; kind: QuestioningTurnKind; locale: Locale },
  ): Promise<QuestioningSessionDto> {
    await refuseIfUnfinished(tx);
    await tx
      .insertInto('questioning_turn')
      .values({
        session_id: key.sessionId,
        initiative_id: key.initiativeId,
        author_id: key.userId,
        number,
        locale,
        kind,
        ...(kind === 'conclusion' && { decided_by: 'author' }),
      })
      .execute();
    return (await this.openSession(tx, key.userId, key.initiativeId))!;
  }

  private openSession(tx: Tx, userId: string, initiativeId: string): Promise<QuestioningSessionDto | null> {
    return this.read(tx, userId, initiativeId, 'open');
  }

  private read(tx: Tx, userId: string, initiativeId: string, which: 'open' | { sessionId: string }): Promise<QuestioningSessionDto | null> {
    return readSession(tx, userId, initiativeId, which, this.availability.isUnreachable);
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

/** Une séance d'un utilisateur, sur une initiative. */
interface SessionKey {
  userId: string;
  initiativeId: string;
  sessionId: string;
}

/** Les colonnes de cette séance : la condition redit la RLS (ADR-0006). */
const ownSession = ({ userId, initiativeId, sessionId }: SessionKey) => ({ id: sessionId, initiative_id: initiativeId, author_id: userId });

const notCurrentTurn = () => new ConflictException({ statusCode: 409, refusal: NOT_CURRENT_TURN });

/** Verrouille sa séance ouverte jusqu'à la fin de la transaction ; faux si elle n'est pas ouverte, ou pas la sienne. */
async function lockOpen(tx: Tx, key: SessionKey): Promise<boolean> {
  const open = await tx
    .selectFrom('questioning_session')
    .select('id')
    .where((eb) => eb.and(ownSession(key)))
    .where('status', '=', 'open')
    .forUpdate()
    .executeTakeFirst();
  return open !== undefined;
}

/** Annule le tour non terminé d'une séance, « annulée par vous » ; rend son identifiant, pour arrêter son appel. */
async function cancelUnfinished(tx: Tx, sessionId: string): Promise<string[]> {
  const turns = await tx
    .updateTable('questioning_turn')
    .set({ status: 'cancelled', cancellation_reason: 'byAuthor' })
    .where('session_id', '=', sessionId)
    .where('status', 'in', UNFINISHED_STATUSES)
    .returning('id')
    .execute();
  return turns.map((turn) => turn.id);
}

/** La séance ouverte de l'utilisateur, ou une des siennes par son identifiant. */
async function readSession(
  tx: Tx,
  userId: string,
  initiativeId: string,
  which: 'open' | { sessionId: string },
  /** Ollama injoignable au dernier appel du traitement de fond (AO5). */
  ollamaUnreachable: boolean,
): Promise<QuestioningSessionDto | null> {
  const session = await tx
    .selectFrom('questioning_session')
    .select(['id', 'theme', 'status'])
    .where('initiative_id', '=', initiativeId)
    .where('author_id', '=', userId)
    .where((eb) => (which === 'open' ? eb('status', '=', 'open') : eb('id', '=', which.sessionId)))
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
    writable: (await authorAccess(tx, initiativeId, 'conductQuestioningSession')) === 'ok',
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
      assistantUnavailable: showsAssistantUnavailable(turn.status, ollamaUnreachable),
    })),
  };
}
