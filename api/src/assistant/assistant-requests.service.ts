import { randomUUID } from 'node:crypto';
import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Inject,
  Injectable,
  Logger,
  NotFoundException,
} from '@nestjs/common';
import {
  type AssistantChange,
  assistantChanges,
  canCancel,
  erasingCancelsFirst,
  hasChangeSignal,
  showsAssistantUnavailable,
  type AssistantRequestDto,
  type AssistantSettings,
  type AssistantUsage,
  type CreateAssistantRequest,
  exceedsDataLimit,
  acceptsScenarios,
  isActionUsage,
  isClosedTicketStatus,
  isRequirementUsage,
  placedOn,
  type Locale,
  readsData,
  sameGherkinLanguage,
  type UnfinishedRequestBody,
  hasUnreadStatus,
  UNREAD_STATUSES,
  type UnreadAdviceListDto,
  type UnreadTurnDto,
  isThemeNumber,
} from '@app/shared';
import { type Selectable, sql } from 'kysely';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { isConstraintViolation } from '../db/pg-errors.js';
import type { AssistantRequestTable } from '../db/schema.js';
import { loadTicketTypes } from '../ticket-types/ticket-types.service.js';
import { AssistantAvailability } from './assistant-availability.js';
import { AssistantContextService } from './assistant-context.service.js';
import { HermesClient, type HermesPort, releaseHermesWork } from './hermes-client.service.js';
import { InstallationSettingsService } from '../admin/installation-settings.service.js';

/** Paramètres de l'assistant en vigueur (AS32), lisibles par tous (migration 0038). */
export async function loadAssistantSettings(tx: Tx): Promise<AssistantSettings> {
  const row = await tx
    .selectFrom('app_settings')
    .select([
      'assistant_concurrency',
      'assistant_quick_timeout_minutes',
      'assistant_thorough_timeout_minutes',
      'assistant_max_data_tokens',
    ])
    .executeTakeFirstOrThrow();
  return {
    concurrency: row.assistant_concurrency,
    quickTimeoutMinutes: row.assistant_quick_timeout_minutes,
    thoroughTimeoutMinutes: row.assistant_thorough_timeout_minutes,
    maxDataTokens: row.assistant_max_data_tokens,
  };
}

/**
 * Demandes à l'assistant de l'utilisateur courant (AS1 à AS4, AS20, AS40) : la
 * RLS ne lui montre que les siennes, sur une initiative dont il est membre.
 */
@Injectable()
export class AssistantRequestsService {
  private readonly logger = new Logger(AssistantRequestsService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly data: AssistantContextService,
    private readonly availability: AssistantAvailability,
    @Inject(HermesClient) private readonly hermes: HermesPort,
    private readonly installation: InstallationSettingsService,
  ) {}

  /**
   * Arrête le travail chez Hermes, à l'adresse notée au passage En cours (RI5) ;
   * pour une demande En attente, ou plus ancienne que cette adresse, l'actuelle.
   * Personne n'attend le résultat : un échec est journalisé, jamais levé.
   */
  private async release(requestId: string, runId: string | null, url: string | null): Promise<void> {
    try {
      const address = url ?? (await this.installation.assistantConnection())?.url;
      if (address) await releaseHermesWork(this.hermes, address, requestId, runId);
    } catch (error) {
      this.logger.warn(`demande ${requestId}, arrêt chez Hermes impossible : ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  list(userId: string, initiativeId: string): Promise<AssistantRequestDto[]> {
    return this.database.asUser(userId, async (tx) => {
      const rows = await tx
        .selectFrom('assistant_request')
        .selectAll()
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .orderBy('created_at', 'desc')
        .execute();
      const current = await this.data.currentElements(
        tx,
        initiativeId,
        rows.flatMap(({ id, usage, status, read_elements, element_ids, locale, initiative_sent }) =>
          // Demandes passées En cours avant la migration 0044 : sans empreinte, sans signal.
          hasChangeSignal(status, { usage, elementIds: element_ids, initiativeSent: initiative_sent }) && read_elements
            ? [{ id, usage, elementIds: element_ids, locale, initiativeSent: initiative_sent }]
            : [],
        ),
      );
      return Promise.all(
        rows.map((row) => {
          const latest = current.get(row.id);
          // Comparé à l'état actuel, lu avec les droits de l'auteur (AS19).
          const changes = latest && row.read_elements ? assistantChanges(row.read_elements, latest) : [];
          return toDto(tx, row, this.availability.isUnreachable, changes);
        }),
      );
    });
  }

  /**
   * Annulation par l'auteur tant que la demande n'est pas terminée (AS6) : le
   * travail s'arrête chez Hermes et sa session est supprimée, sans avis partiel.
   * Une demande déjà terminée est rendue telle quelle (son avis vient d'arriver).
   */
  async cancel(userId: string, initiativeId: string, requestId: string): Promise<AssistantRequestDto> {
    const { dto, runId, url, cancelled } = await this.database.asUser(userId, async (tx) => {
      const found = await tx
        .selectFrom('assistant_request')
        .selectAll()
        .where('id', '=', requestId)
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .forUpdate()
        .executeTakeFirst();
      if (!found) throw new NotFoundException();
      if (!canCancel(found.status)) return { dto: await toDto(tx, found, this.availability.isUnreachable), runId: null, url: null, cancelled: false };
      const row = await tx
        .updateTable('assistant_request')
        .set({ status: 'cancelled', cancellation_reason: 'byAuthor' })
        .where('id', '=', requestId)
        .returningAll()
        .executeTakeFirstOrThrow();
      return { dto: await toDto(tx, row, this.availability.isUnreachable), runId: row.hermes_run_id, url: row.hermes_url, cancelled: true };
    });
    // Après la validation : la demande ne peut plus passer En cours ni recevoir d'avis.
    // L'auteur n'attend pas Hermes ; ses refus sont journalisés par le client.
    if (cancelled) void this.release(requestId, runId, url);
    return dto;
  }

  /**
   * Effacement définitif par l'auteur, sans trace (AS9, AS34) : sa demande
   * `requestId`, ou toutes ses demandes de l'initiative sans `requestId`. Une
   * demande non terminée est d'abord annulée : son travail s'arrête chez Hermes
   * et sa session est supprimée.
   */
  async erase(userId: string, initiativeId: string, requestId?: string): Promise<void> {
    const released = await this.database.asUser(userId, async (tx) => {
      let query = tx
        .selectFrom('assistant_request')
        .select(['id', 'status', 'hermes_run_id', 'hermes_url'])
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId);
      if (requestId) query = query.where('id', '=', requestId);
      const found = await query.forUpdate().execute();
      if (requestId && found.length === 0) throw new NotFoundException();
      if (found.length === 0) return [];
      const unfinished = found.filter((r) => erasingCancelsFirst(r.status));
      if (unfinished.length > 0) {
        await tx
          .updateTable('assistant_request')
          .set({ status: 'cancelled', cancellation_reason: 'byAuthor' })
          .where('id', 'in', unfinished.map((r) => r.id))
          .execute();
      }
      await tx
        .deleteFrom('assistant_request')
        .where('id', 'in', found.map((r) => r.id))
        .execute();
      return unfinished.map((r) => ({ id: r.id, runId: r.hermes_run_id, url: r.hermes_url }));
    });
    // Après la validation, comme l'annulation : l'auteur n'attend pas Hermes.
    for (const { id, runId, url } of released) void this.release(id, runId, url);
  }

  /**
   * Ouverture de la carte d'un avis par son auteur (AS23) : une demande Répondue
   * ou Échouée pas encore ouverte devient lue, datée par la base ; ouvrir une
   * carte déjà lue ou d'un autre statut ne change rien.
   */
  async open(userId: string, initiativeId: string, requestId: string): Promise<void> {
    await this.database.asUser(userId, async (tx) => {
      const opened = await tx
        .updateTable('assistant_request')
        .set({ opened_at: sql<Date>`now()` })
        .where('id', '=', requestId)
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .where('status', 'in', [...UNREAD_STATUSES])
        .where('opened_at', 'is', null)
        .executeTakeFirst();
      if (opened.numUpdatedRows > 0n) return;
      const found = await tx
        .selectFrom('assistant_request')
        .select('id')
        .where('id', '=', requestId)
        .where('initiative_id', '=', initiativeId)
        .where('author_id', '=', userId)
        .executeTakeFirst();
      if (!found) throw new NotFoundException();
    });
  }

  /**
   * Avis non lus de l'auteur, toutes initiatives confondues, pour le compteur
   * global (AS23) : la RLS ne montre que ses demandes sur une initiative dont il
   * est encore membre, si bien qu'une initiative quittée ne compte pas.
   */
  async unread(userId: string): Promise<UnreadAdviceListDto> {
    // Sans adresse d'Ollama, rien n'évoque les séances (AO4).
    const withTurns = await this.installation.hasOrientation();
    return this.database.asUser(userId, async (tx) => {
      const rows = await tx
        .selectFrom('assistant_request as r')
        .innerJoin('initiative as i', 'i.id', 'r.initiative_id')
        .select([
          'r.id',
          'r.initiative_id',
          'i.code',
          'i.name',
          'r.usage',
          'r.element_ids',
          'r.element_references',
          'r.placed_on_page',
          'r.status',
          'r.failure_reason',
          'r.created_at',
        ])
        .where('r.author_id', '=', userId)
        .where('r.status', 'in', [...UNREAD_STATUSES])
        .where('r.opened_at', 'is', null)
        .orderBy('r.created_at', 'desc')
        .execute();
      const { rows: unfinished } = await sql<{ usage: string }>`SELECT usage FROM my_unfinished_assistant_request()`.execute(tx);
      // L'élément d'origine, lu avec les droits de l'auteur : supprimé, la demande ne se voit plus que dans le fil.
      const existing = new Map<string, Set<string>>();
      for (const table of ['page', 'ticket', 'requirement'] as const) {
        const ids = rows.flatMap((row) => (placedOn(placement(row)) === table && row.element_ids[0] ? [row.element_ids[0]] : []));
        existing.set(table, await existingIds(tx, table, ids));
      }
      const elementExists = (row: { usage: AssistantUsage; placed_on_page: boolean; element_ids: string[] }): boolean => {
        const table = placedOn(placement(row));
        const first = row.element_ids[0];
        return !first || !table || (existing.get(table)?.has(first) ?? false);
      };
      return {
        unread: rows.flatMap((row) =>
          hasUnreadStatus(row.status)
            ? [
                {
                  id: row.id,
                  initiative: { id: row.initiative_id, code: row.code, name: row.name },
                  usage: row.usage,
                  elementIds: row.element_ids,
                  elementReferences: row.element_references,
                  placedOnPage: row.placed_on_page,
                  status: row.status,
                  failureReason: row.failure_reason,
                  createdAt: row.created_at.toISOString(),
                  elementExists: elementExists(row),
                },
              ]
            : [],
        ),
        turns: withTurns ? await unreadTurns(tx, userId) : [],
        hasUnfinished: unfinished.length > 0,
      };
    });
  }

  async create(
    userId: string,
    initiativeId: string,
    { usage, mode, locale, question, elementIds, initiativeSent, placedOnPage }: CreateAssistantRequest,
  ): Promise<AssistantRequestDto> {
    await this.database.asUser(userId, async (tx) => {
      await refuseIfUnfinished(tx);
      // Préparer un atelier : sur un ticket Action non fermé de l'initiative (AS10, AS22).
      if (isActionUsage(usage) && !(await isOpenAction(tx, initiativeId, elementIds[0]!))) throw new BadRequestException();
      // Brouillon Gherkin : exigences de solution fonctionnelles de l'initiative, de même langue (AS10, AS29b).
      if (isRequirementUsage(usage) && !(await areGherkinRequirements(tx, initiativeId, elementIds, locale))) {
        throw new BadRequestException();
      }
    });

    // Estimation à la création, sur les données lues avec les droits de l'auteur,
    // contenu des pages choisies compris (AS20, AS21) ; la question libre ne lit
    // que ce que l'auteur y a joint (AS42), et rien sans données jointes (AS11).
    let data: string | null = null;
    if (readsData({ usage, elementIds, initiativeSent })) {
      const read = await this.data.read(userId, initiativeId, { usage, elementIds, initiativeSent }, locale);
      // Élément choisi introuvable dans l'initiative : la demande est mal formée.
      if (read.outcome === 'elementGone' || read.outcome === 'elementUnsuitable') throw new BadRequestException();
      if (read.outcome !== 'read') throw new ForbiddenException();
      data = read.text;
    }

    return this.database.asUser(userId, async (tx) => {
      const settings = await loadAssistantSettings(tx);
      if (data != null && exceedsDataLimit(data, settings.maxDataTokens)) {
        throw new BadRequestException({ statusCode: 400, refusal: 'dataTooLarge' });
      }
      try {
        const row = await tx
          .insertInto('assistant_request')
          .values({
            id: randomUUID(),
            initiative_id: initiativeId,
            author_id: userId,
            usage,
            // La page d'origine en premier : l'avis s'y range (décision du 26.11.2026).
            element_ids: elementIds,
            question: question ?? null,
            mode,
            // Choix de l'auteur, figé avec la demande (AS41, migration 0048).
            initiative_sent: initiativeSent,
            // Question libre posée depuis une page, restée jointe : elle s'y range (AS42, migration 0049).
            placed_on_page: placedOnPage,
            locale,
          })
          .returningAll()
          .executeTakeFirstOrThrow();
        return await toDto(tx, row, this.availability.isUnreachable);
      } catch (error) {
        // Deux demandes envoyées en même temps : la seconde est refusée (AS3).
        if (isConstraintViolation(error, 'assistant_request_one_unfinished')) {
          throw await this.database.asUser(userId, async (again) => (await unfinishedRefusal(again)) ?? error);
        }
        throw error;
      }
    });
  }
}

/** Tours de séance prêts ou échoués, pas encore ouverts (AO40) : les siens seulement, sur les initiatives dont il est encore membre (RLS). */
async function unreadTurns(tx: Tx, userId: string): Promise<UnreadTurnDto[]> {
  const rows = await tx
    .selectFrom('questioning_turn as t')
    .innerJoin('questioning_session as s', 's.id', 't.session_id')
    .innerJoin('initiative as i', 'i.id', 't.initiative_id')
    .select(['t.id', 't.initiative_id', 'i.code', 'i.name', 's.theme', 't.session_id', 's.status as session_status', 't.status', 't.failure_reason', 't.created_at'])
    .where('t.author_id', '=', userId)
    .where('t.status', 'in', [...UNREAD_STATUSES])
    .where('t.opened_at', 'is', null)
    .orderBy('t.created_at', 'desc')
    .execute();
  return rows.flatMap((row) =>
    hasUnreadStatus(row.status) && isThemeNumber(row.theme)
      ? [
          {
            id: row.id,
            initiative: { id: row.initiative_id, code: row.code, name: row.name },
            theme: row.theme,
            ...(row.session_status !== 'open' && { endedSessionId: row.session_id }),
            status: row.status,
            failureReason: row.failure_reason,
            createdAt: row.created_at.toISOString(),
          },
        ]
      : [],
  );
}

/** Ce qui décide du rangement d'une demande (placedOn, AS22, AS42). */
const placement = (row: { usage: AssistantUsage; placed_on_page: boolean }) => ({ usage: row.usage, placedOnPage: row.placed_on_page });

/** Éléments encore présents parmi `ids`, lus avec les droits de l'auteur. */
async function existingIds(tx: Tx, table: 'page' | 'ticket' | 'requirement', ids: readonly string[]): Promise<Set<string>> {
  if (ids.length === 0) return new Set();
  const rows = await tx.selectFrom(table).select('id').where('id', 'in', [...ids]).execute();
  return new Set(rows.map((row) => row.id));
}

/** Ticket Action de l'initiative, lisible par l'auteur, à un statut non fermé. */
async function isOpenAction(tx: Tx, initiativeId: string, ticketId: string): Promise<boolean> {
  const row = await tx
    .selectFrom('ticket')
    .select('status')
    .where('initiative_id', '=', initiativeId)
    .where('id', '=', ticketId)
    .where('type', '=', 'action')
    .executeTakeFirst();
  return row != null && !isClosedTicketStatus(await loadTicketTypes(tx), 'action', row.status);
}

/**
 * Exigences de l'initiative lisibles par l'auteur, toutes de solution
 * fonctionnelles, de la langue de la première (gherkinDraftLanguage, AS29b).
 */
async function areGherkinRequirements(tx: Tx, initiativeId: string, requirementIds: readonly string[], locale: Locale): Promise<boolean> {
  const rows = await tx
    .selectFrom('requirement as r')
    .leftJoin('gherkin_feature as f', 'f.requirement_id', 'r.id')
    .select(['r.id', 'r.type', 'r.subtype', 'f.language'])
    .where('r.initiative_id', '=', initiativeId)
    .where('r.id', 'in', [...requirementIds])
    .execute();
  const byId = new Map(rows.map((row) => [row.id, row]));
  const chosen = requirementIds.map((id) => byId.get(id));
  if (chosen.some((row) => !row || !acceptsScenarios(row))) return false;
  return sameGherkinLanguage(
    chosen.map((row) => ({ featureLanguage: row!.language })),
    locale,
  );
}

/** Une seule demande non terminée par personne, toutes initiatives confondues (AS3), tour de séance compris (AO40). */
export async function refuseIfUnfinished(tx: Tx): Promise<void> {
  const refusal = await unfinishedRefusal(tx);
  if (refusal) throw refusal;
}

export async function unfinishedRefusal(tx: Tx): Promise<ConflictException | null> {
  const { rows } = await sql<Pick<UnfinishedRequestBody, 'usage' | 'status'>>`
    SELECT usage, status FROM my_unfinished_assistant_request()`.execute(tx);
  const unfinished = rows[0];
  if (!unfinished) return null;
  const body: UnfinishedRequestBody & { statusCode: number } = { statusCode: 409, refusal: 'unfinished', ...unfinished };
  return new ConflictException(body);
}

/** `hermesUnreachable` : Hermes injoignable au dernier appel du traitement de fond (AS38). */
async function toDto(
  tx: Tx,
  row: Selectable<AssistantRequestTable>,
  hermesUnreachable: boolean,
  /** Signal de changement, calculé par la liste seule (AS19). */
  changes: AssistantChange[] = [],
): Promise<AssistantRequestDto> {
  let queueAhead: number | null = null;
  if (row.status === 'pending') {
    const { rows } = await sql<{ ahead: number | null }>`SELECT assistant_queue_ahead(${row.id}::uuid) AS ahead`.execute(tx);
    queueAhead = rows[0]?.ahead ?? null;
  }
  return {
    id: row.id,
    initiativeId: row.initiative_id,
    usage: row.usage,
    elementIds: row.element_ids,
    elementReferences: row.element_references,
    mode: row.mode,
    initiativeSent: row.initiative_sent,
    placedOnPage: row.placed_on_page,
    question: row.question,
    status: row.status,
    createdAt: row.created_at.toISOString(),
    readAt: row.read_at?.toISOString() ?? null,
    finishedAt: row.finished_at?.toISOString() ?? null,
    timeoutMinutes: row.timeout_minutes,
    advice: row.advice,
    failureReason: row.failure_reason,
    cancellationReason: row.cancellation_reason,
    openedAt: row.opened_at?.toISOString() ?? null,
    queueAhead,
    assistantUnavailable: showsAssistantUnavailable(row.status, hermesUnreachable),
    changes,
  };
}
