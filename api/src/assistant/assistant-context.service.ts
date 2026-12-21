import { Injectable } from '@nestjs/common';
import {
  acceptsScenarios,
  type AssistantContext,
  assistantContextText,
  babokSectionLabel,
  type BabokDto,
  type BabokElementDto,
  can,
  gherkinDraftLanguage,
  type InitiativeAction,
  type InitiativeRole,
  isActionUsage,
  isClosedTicketStatus,
  isPageUsage,
  isRequirementUsage,
  linkSide,
  type Locale,
  memberName,
  onlyChosenPages,
  type AssistantUsage,
  type ReadElement,
  readElements,
  receivesBabok,
  type RequirementStatus,
  requirementStatusLabel,
  requirementStatusSince,
  type StakeholderRole,
  suggestedActionText,
  ticketStatusLabel,
  ticketTypeLabel,
} from '@app/shared';
import { sql } from 'kysely';
import { BabokService } from '../babok/babok.service.js';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { loadRequirementStatuses } from '../requirement-statuses/requirement-statuses.service.js';
import { SuggestedActionsService } from '../suggested-actions/suggested-actions.service.js';
import { loadTicketTypes } from '../ticket-types/ticket-types.service.js';

/** Droits de l'auteur au moment de la lecture (AS8, AS17). */
export type AuthorAccess = 'ok' | 'accessLost' | 'accountDeactivated';

/**
 * Issue de la lecture (AS8, AS17) : les données lues, avec les références de
 * l'élément choisi (pages, action ou exigences) dans l'ordre de la demande, et
 * pour le brouillon Gherkin sa langue ; les droits perdus ; un élément choisi qui
 * n'existe plus ; ou une exigence qui n'est plus de solution fonctionnelle.
 */
export type ReadResult =
  | {
      outcome: 'read';
      text: string;
      references: string[];
      language?: Locale;
      /** Empreintes des éléments transmis, pour le signal de changement (AS19). */
      elements: ReadElement[];
    }
  | { outcome: Exclude<AuthorAccess, 'ok'> }
  | { outcome: 'elementGone' }
  | { outcome: 'elementUnsuitable' };

/**
 * Ce que la demande fait lire : son usage et l'élément choisi (AS14). Une
 * question libre ne passe par ici qu'avec des données jointes (readsData, AS42).
 */
export interface ReadRequest {
  usage: AssistantUsage;
  /**
   * Élément choisi : les pages ou les exigences, celle d'origine en premier, ou
   * l'action ; les pages jointes à une question libre ; vide sans élément.
   */
  elementIds: readonly string[];
  /** L'initiative est transmise ; faux seulement pour Relire une page, la traçabilité et la question libre (AS41, AS42). */
  initiativeSent: boolean;
}

/**
 * Pages à lire : celles choisies pour Relire une page et la traçabilité, celles
 * jointes à une question libre, leur contenu seul (AS42) ; aucune sinon.
 */
const readsPages = ({ usage, elementIds }: Pick<ReadRequest, 'usage' | 'elementIds'>): boolean =>
  isPageUsage(usage) || (usage === 'free_question' && elementIds.length > 0);

/** Données lues selon le choix de l'auteur (AS41) : toute l'initiative, ou les pages choisies seules. */
const transmitted = (data: Omit<AssistantContext, 'initiativeSent'>, initiativeSent: boolean): AssistantContext =>
  initiativeSent ? { ...data, initiativeSent } : onlyChosenPages({ ...data, initiativeSent });

/** Toute l'initiative, sans élément choisi : ce que lit l'avis d'orientation (AO12). */
const wholeInitiative = (
  common: Omit<AssistantContext, 'initiativeSent' | 'chosenPages' | 'chosenAction' | 'chosenRequirements'>,
): AssistantContext => ({ ...common, initiativeSent: true, chosenPages: [], chosenAction: null, chosenRequirements: [] });

const name = (row: { user_id: string; email: string | null; display_name: string | null }) =>
  memberName({ userId: row.user_id, email: row.email, displayName: row.display_name });

/**
 * Données lues par l'assistant (AS14 à AS18, ADR-0022 point 1), avec l'identité
 * de l'auteur et par les deux barrières de l'ADR-0006 : la règle de roles.ts
 * (askAssistant), puis la RLS de chaque requête, dans une seule transaction.
 * Le texte est assemblé par @app/shared (assistantContextText).
 */
@Injectable()
export class AssistantContextService {
  constructor(
    private readonly database: DatabaseService,
    private readonly babok: BabokService,
    private readonly suggestedActions: SuggestedActionsService,
  ) {}

  /**
   * Données lues pour un usage qui lit l'initiative (AS14) : la partie commune,
   * le référentiel BABOK pour Prochaines étapes, Faire le point et Préparer un
   * atelier, les pages choisies pour Relire une page et la traçabilité, l'action
   * choisie pour Préparer un atelier. La question libre n'en lit que ce que
   * l'auteur y a joint (AS42) ; sans rien de joint, elle ne passe pas par ici (AS11).
   */
  read(authorId: string, initiativeId: string, { usage, elementIds, initiativeSent }: ReadRequest, locale: Locale): Promise<ReadResult> {
    return this.database.asUser(authorId, async (tx) => {
      const access = await authorAccess(tx, initiativeId);
      if (access !== 'ok') return { outcome: access };
      const chosenPages = readsPages({ usage, elementIds })
        ? await readChosenPages(tx, initiativeId, elementIds, usage === 'check_traceability')
        : [];
      const chosenAction = isActionUsage(usage) ? await readChosenAction(tx, initiativeId, elementIds, locale) : undefined;
      const chosenRequirements = isRequirementUsage(usage) ? await readChosenRequirements(tx, initiativeId, elementIds, locale) : [];
      // Élément choisi supprimé entre-temps (AS17).
      if (chosenPages === null || chosenAction === null || chosenRequirements === null) return { outcome: 'elementGone' };
      // Exigence qui n'est plus de solution fonctionnelle (AS17).
      if (chosenRequirements === 'unsuitable') return { outcome: 'elementUnsuitable' };
      const data = transmitted(
        {
          ...(await this.readCommon(tx, initiativeId, locale, { babok: receivesBabok(usage), suggestedActions: initiativeSent })),
          chosenPages,
          chosenAction: chosenAction ?? null,
          chosenRequirements,
        },
        initiativeSent,
      );
      const text = assistantContextText(locale, data);
      const elements = readElements(data);
      if (chosenAction) return { outcome: 'read', text, references: [chosenAction.reference], elements };
      if (chosenRequirements.length > 0) {
        // Le brouillon a la langue de la première exigence choisie (AS29b).
        const language = chosenRequirements[0]!.language;
        return { outcome: 'read', text, references: chosenRequirements.map((r) => r.reference), language, elements };
      }
      return { outcome: 'read', text, references: chosenPages.map((p) => p.reference), elements };
    });
  }

  /**
   * Empreintes de l'état actuel, pour comparer à celles de la lecture (AS19), sous
   * la RLS de l'utilisateur de `tx`, l'auteur des demandes. Un élément choisi
   * supprimé depuis est simplement absent : il apparaîtra « supprimé ». Les actions
   * suggérées et le référentiel BABOK ne comptent pas : ils ne sont pas relus.
   */
  async currentElements(
    tx: Tx,
    initiativeId: string,
    requests: readonly ({ id: string; locale: Locale } & ReadRequest)[],
  ): Promise<Map<string, ReadElement[]>> {
    // Partie commune lue une fois par langue : les libellés en dépendent.
    const common = new Map<Locale, Awaited<ReturnType<AssistantContextService['readCommon']>>>();
    const result = new Map<string, ReadElement[]>();
    for (const { id, usage, elementIds, locale, initiativeSent } of requests) {
      if (!common.has(locale)) common.set(locale, await this.readCommon(tx, initiativeId, locale, { babok: false, suggestedActions: false }));
      const chosenAction = isActionUsage(usage) ? await readChosenAction(tx, initiativeId, elementIds, locale) : null;
      const chosenRequirements = isRequirementUsage(usage) ? await readChosenRequirements(tx, initiativeId, elementIds, locale, { partial: true }) : [];
      // Comparé à ce qui serait transmis aujourd'hui, selon le même choix (AS19, AS41).
      const data = transmitted(
        {
          ...common.get(locale)!,
          chosenPages: readsPages({ usage, elementIds }) ? ((await readChosenPages(tx, initiativeId, elementIds, usage === 'check_traceability', { partial: true })) ?? []) : [],
          chosenAction,
          chosenRequirements: Array.isArray(chosenRequirements) ? chosenRequirements : [],
        },
        initiativeSent,
      );
      result.set(id, readElements(data));
    }
    return result;
  }

  /** Toute l'initiative, référentiel BABOK et actions suggérées compris : données de l'avis d'orientation (AO12). */
  async readInitiative(tx: Tx, initiativeId: string, locale: Locale): Promise<AssistantContext> {
    return wholeInitiative(await this.readCommon(tx, initiativeId, locale, { babok: true, suggestedActions: 'withKeys' }));
  }

  /** Empreintes de toute l'initiative, pour comparer à celles d'un avis d'orientation (AO8, AO19). */
  async currentInitiativeElements(tx: Tx, initiativeId: string, locale: Locale): Promise<ReadElement[]> {
    return readElements(wholeInitiative(await this.readCommon(tx, initiativeId, locale, { babok: false, suggestedActions: false })));
  }

  /** Partie commune des données lues (AS14), avec le référentiel BABOK et les actions suggérées si demandés. */
  private async readCommon(
    tx: Tx,
    initiativeId: string,
    locale: Locale,
    /** « withKeys » : les actions suggérées avec leur clé (« R12 »), que l'avis d'orientation peut citer. */
    include: { babok: boolean; suggestedActions: boolean | 'withKeys' },
  ): Promise<Omit<AssistantContext, 'initiativeSent' | 'chosenPages' | 'chosenAction' | 'chosenRequirements'>> {
    const now = new Date();
    const babok: BabokDto = await this.babok.load(tx);
    const ticketTypes = await loadTicketTypes(tx);
    const requirementStatuses = await loadRequirementStatuses(tx);

    const initiative = await tx
      .selectFrom('initiative')
      .select([
        'code',
        'name',
        'archived_at',
        'analysis_approach',
        'agile_extension_enabled',
        sql<string | null>`start_date::text`.as('start_date'),
        sql<string | null>`planned_end_date::text`.as('planned_end_date'),
      ])
      .where('id', '=', initiativeId)
      .executeTakeFirstOrThrow();
    const members = await tx
      .selectFrom('initiative_member as m')
      .innerJoin('app_user as u', 'u.id', 'm.user_id')
      .select(['m.user_id', 'm.role', 'u.email', 'u.display_name'])
      .where('m.initiative_id', '=', initiativeId)
      .orderBy('m.created_at')
      .execute();

    const stakeholders = await tx
      .selectFrom('stakeholder')
      .select(['id', 'name', sql<StakeholderRole[]>`roles::text[]`.as('roles'), 'influence', 'interest'])
      .where('initiative_id', '=', initiativeId)
      .orderBy('name')
      .execute();
    const stakeholderName = new Map(stakeholders.map((s) => [s.id, s.name]));
    const names = (ids: string[]) => ids.map((id) => stakeholderName.get(id) ?? '').filter(Boolean).sort((a, b) => a.localeCompare(b));

    const needs = await tx
      .selectFrom('need')
      .select(['id', 'reference', 'title', 'nature', 'description'])
      .where('initiative_id', '=', initiativeId)
      .orderBy('reference')
      .execute();
    const needReference = new Map(needs.map((n) => [n.id, n.reference]));
    const needSources = await tx
      .selectFrom('need_stakeholder')
      .select(['need_id', 'stakeholder_id'])
      .where('initiative_id', '=', initiativeId)
      .execute();

    const requirements = await tx
      .selectFrom('requirement')
      .select(['id', 'reference', 'title', 'statement', 'type', 'subtype', 'status', 'parent_id'])
      .where('initiative_id', '=', initiativeId)
      .orderBy('reference')
      .execute();
    const requirementReference = new Map(requirements.map((r) => [r.id, r.reference]));
    const requirementNeeds = await tx
      .selectFrom('requirement_need')
      .select(['requirement_id', 'need_id'])
      .where('initiative_id', '=', initiativeId)
      .execute();
    const requirementSources = await tx
      .selectFrom('requirement_stakeholder')
      .select(['requirement_id', 'stakeholder_id'])
      .where('initiative_id', '=', initiativeId)
      .execute();
    // Seul l'historique des statuts sert : la date du dernier changement (AS16), jamais les versions (AS15).
    const versions = await tx
      .selectFrom('requirement_version')
      .select(['requirement_id', 'changed_at', sql<RequirementStatus>`snapshot ->> 'status'`.as('status')])
      .where('initiative_id', '=', initiativeId)
      .orderBy('id')
      .execute();

    const tickets = await tx
      .selectFrom('ticket as t')
      .leftJoin('app_user as u', 'u.id', 't.assignee_id')
      .leftJoin('ticket as e', 'e.id', 't.epic_id')
      .select([
        't.id',
        't.type',
        't.reference',
        't.title',
        't.status',
        't.description',
        't.task_id',
        't.technique_id',
        't.agile_technique_id',
        't.assignee_id',
        'u.email',
        'u.display_name',
        'e.reference as epic_reference',
        sql<string | null>`t.due_date::text`.as('due_date'),
      ])
      .where('t.initiative_id', '=', initiativeId)
      .orderBy('t.reference')
      .execute();

    const pages = await tx
      .selectFrom('page')
      .select(['id', 'reference', 'title', 'parent_id'])
      .where('initiative_id', '=', initiativeId)
      .orderBy('reference')
      .execute();
    const pageReference = new Map(pages.map((p) => [p.id, p.reference]));

    const suggested = initiative.archived_at || !include.suggestedActions ? [] : await this.suggestedActions.listIn(tx, initiativeId);

    /** Élément du référentiel, avec son numéro (« 3.1 Planifier… », « EA 5.1 … »). */
    const element = (list: readonly BabokElementDto[], id: string | null) => {
      const found = id ? list.find((e) => e.id === id) : undefined;
      return found ? `${babokSectionLabel(found, locale)} ${found.name[locale]}` : null;
    };
    const coveredTasks = new Set(tickets.filter((t) => t.type === 'action' && t.task_id).map((t) => t.task_id));

    return {
      now: now.toISOString(),
      // Date du jour dans le fuseau du serveur, comme les actions suggérées.
      today: now.toLocaleDateString('sv-SE'),
      initiative: {
        code: initiative.code,
        name: initiative.name,
        archived: initiative.archived_at != null,
        analysisApproach: initiative.analysis_approach,
        startDate: initiative.start_date,
        plannedEndDate: initiative.planned_end_date,
        agileExtensionEnabled: initiative.agile_extension_enabled,
        members: members.map((m) => ({ name: name(m), role: m.role as InitiativeRole })),
      },
      stakeholders: stakeholders.map((s) => ({ id: s.id, name: s.name, roles: s.roles, influence: s.influence, interest: s.interest })),
      needs: needs.map((n) => ({
        reference: n.reference,
        title: n.title,
        nature: n.nature,
        description: n.description,
        sources: names(needSources.filter((l) => l.need_id === n.id).map((l) => l.stakeholder_id)),
      })),
      requirements: requirements.map((r) => ({
        reference: r.reference,
        title: r.title,
        type: r.type,
        subtype: r.subtype,
        status: requirementStatusLabel(requirementStatuses, r.status, locale),
        // L'état actuel complète l'historique, comme pour les actions suggérées.
        statusSince: requirementStatusSince([
          ...versions
            .filter((v) => v.requirement_id === r.id)
            .map((v) => ({ changedAt: v.changed_at.toISOString(), status: v.status })),
          { changedAt: now.toISOString(), status: r.status },
        ]),
        statement: r.statement,
        parent: r.parent_id ? (requirementReference.get(r.parent_id) ?? null) : null,
        needs: requirementNeeds
          .filter((l) => l.requirement_id === r.id)
          .map((l) => needReference.get(l.need_id) ?? '')
          .filter(Boolean)
          .sort(),
        sources: names(requirementSources.filter((l) => l.requirement_id === r.id).map((l) => l.stakeholder_id)),
      })),
      tickets: tickets.map((t) => {
        const closed = isClosedTicketStatus(ticketTypes, t.type, t.status);
        return {
          reference: t.reference,
          typeCode: t.type,
          type: ticketTypeLabel(ticketTypes, t.type, locale),
          title: t.title,
          status: ticketStatusLabel(ticketTypes, t.type, t.status, locale),
          closed,
          dueDate: t.due_date,
          assignee: t.assignee_id ? name({ user_id: t.assignee_id, email: t.email, display_name: t.display_name }) : null,
          epic: t.epic_reference,
          task: element(babok.tasks, t.task_id),
          technique: element(babok.techniques, t.technique_id) ?? element(babok.agile.techniques, t.agile_technique_id),
          // Jamais la description d'un ticket fermé (AS15).
          description: closed ? null : t.description,
        };
      }),
      suggestedActions: suggested.map((s) => ({
        ...suggestedActionText(babok, locale, s),
        ...(include.suggestedActions === 'withKeys' && { key: s.key }),
      })),
      pages: pages.map((p) => ({
        reference: p.reference,
        title: p.title,
        parent: p.parent_id ? (pageReference.get(p.parent_id) ?? null) : null,
      })),
      // Référentiel BABOK, selon l'usage (AS14).
      babok: include.babok
        ? {
            tasks: babok.tasks.map((task) => ({ id: task.id, label: element(babok.tasks, task.id)!, covered: coveredTasks.has(task.id) })),
            agileHorizons: initiative.agile_extension_enabled
              ? babok.agile.horizons.map((h) => element(babok.agile.horizons, h.id)!)
              : null,
          }
        : null,
    };
  }
}

/**
 * Exigences choisies pour le brouillon Gherkin, dans l'ordre de la demande, sous
 * la RLS de l'auteur (ticket 07, point 3) : la langue de leur fonctionnalité,
 * sinon la langue d'ACTA de l'auteur (gherkinDraftLanguage), leur Contexte et
 * leurs scénarios, dans leur ordre. Null si l'une n'existe plus ; « unsuitable »
 * si l'une n'est plus de solution fonctionnelle (AS17).
 */
async function readChosenRequirements(
  tx: Tx,
  initiativeId: string,
  requirementIds: readonly string[],
  locale: Locale,
  /** Pour la comparaison (AS19) : les exigences encore présentes, quel que soit leur type. */
  { partial = false } = {},
): Promise<AssistantContext['chosenRequirements'] | 'unsuitable' | null> {
  if (requirementIds.length === 0) return null;
  let ids = [...requirementIds];
  const rows = await tx
    .selectFrom('requirement as r')
    .leftJoin('gherkin_feature as f', 'f.requirement_id', 'r.id')
    .leftJoin('gherkin_background as b', 'b.requirement_id', 'r.id')
    .select(['r.id', 'r.reference', 'r.title', 'r.type', 'r.subtype', 'f.language', 'b.text as background'])
    .where('r.initiative_id', '=', initiativeId)
    .where('r.id', 'in', ids)
    .execute();
  const byId = new Map(rows.map((row) => [row.id, row]));
  if (partial) ids = ids.filter((id) => byId.has(id));
  else {
    if (ids.some((id) => !byId.has(id))) return null;
    if (rows.some((row) => !acceptsScenarios(row))) return 'unsuitable';
  }
  if (ids.length === 0) return [];
  const scenarios = await tx
    .selectFrom('gherkin_scenario')
    .select(['requirement_id', 'reference', 'title', 'text'])
    .where('initiative_id', '=', initiativeId)
    .where('requirement_id', 'in', ids)
    .orderBy('position')
    .execute();
  return ids.map((id) => {
    const row = byId.get(id)!;
    return {
      reference: row.reference,
      title: row.title,
      language: gherkinDraftLanguage(row.language, locale),
      background: row.background,
      scenarios: scenarios.filter((s) => s.requirement_id === id).map(({ reference, title, text }) => ({ reference, title, text })),
    };
  });
}

/**
 * Action choisie pour Préparer un atelier, sous la RLS de l'auteur (ticket 07,
 * point 3) : sa description, ses parties prenantes concernées et ses liens,
 * ceux de son onglet Liens (tickets avec leur nature, besoins, exigences, pages).
 * Null si elle n'existe plus, ou n'est plus une action de l'initiative (AS17).
 * Fermée entre-temps, la demande se poursuit, description comprise : exception
 * à AS15 décidée par la responsable le 29.11.2026 (AS17).
 */
async function readChosenAction(
  tx: Tx,
  initiativeId: string,
  elementIds: readonly string[],
  locale: Locale,
): Promise<AssistantContext['chosenAction']> {
  const [actionId] = elementIds;
  if (!actionId || elementIds.length !== 1) return null;
  const action = await tx
    .selectFrom('ticket')
    .select(['id', 'reference', 'title', 'description'])
    .where('initiative_id', '=', initiativeId)
    .where('id', '=', actionId)
    .where('type', '=', 'action')
    .executeTakeFirst();
  if (!action) return null;

  const stakeholders = await tx
    .selectFrom('action_stakeholder as l')
    .innerJoin('stakeholder as s', 's.id', 'l.stakeholder_id')
    .select('s.name')
    .where('l.initiative_id', '=', initiativeId)
    .where('l.ticket_id', '=', actionId)
    .execute();
  const ticketLinks = await tx
    .selectFrom('ticket_link as l')
    .innerJoin('ticket as source', 'source.id', 'l.source_id')
    .innerJoin('ticket as target', 'target.id', 'l.target_id')
    .select(['l.source_id', 'l.target_id', 'l.kind', 'source.reference as source_reference', 'target.reference as target_reference'])
    .where('l.initiative_id', '=', initiativeId)
    .where((eb) => eb.or([eb('l.source_id', '=', actionId), eb('l.target_id', '=', actionId)]))
    .execute();
  const needs = await tx
    .selectFrom('ticket_need as l')
    .innerJoin('need as n', 'n.id', 'l.need_id')
    .select('n.reference')
    .where('l.initiative_id', '=', initiativeId)
    .where('l.ticket_id', '=', actionId)
    .execute();
  const requirements = await tx
    .selectFrom('ticket_requirement as l')
    .innerJoin('requirement as r', 'r.id', 'l.requirement_id')
    .select('r.reference')
    .where('l.initiative_id', '=', initiativeId)
    .where('l.ticket_id', '=', actionId)
    .execute();
  const pages = await tx
    .selectFrom('page_ticket as l')
    .innerJoin('page as p', 'p.id', 'l.page_id')
    .select('p.reference')
    .where('l.initiative_id', '=', initiativeId)
    .where('l.ticket_id', '=', actionId)
    .execute();

  const references = (rows: { reference: string }[]) => rows.map((r) => r.reference).sort();
  return {
    reference: action.reference,
    title: action.title,
    // Même fermée depuis la demande (décision du 29.11.2026).
    description: action.description,
    stakeholders: stakeholders.map((s) => s.name).sort((a, b) => a.localeCompare(b, locale)),
    links: {
      tickets: ticketLinks
        .map((l) => ({
          side: linkSide({ sourceId: l.source_id, targetId: l.target_id, kind: l.kind }, actionId),
          reference: l.source_id === actionId ? l.target_reference : l.source_reference,
        }))
        .sort((a, b) => a.reference.localeCompare(b.reference)),
      needs: references(needs),
      requirements: references(requirements),
      pages: references(pages),
    },
  };
}

/**
 * Pages choisies, dans l'ordre de la demande, sous la RLS de l'auteur : leur
 * dernier enregistrement (l'état actuel de la page) et, pour la traçabilité,
 * leurs liens (ticket 07, point 3). Null si l'une n'existe plus (AS17).
 */
async function readChosenPages(
  tx: Tx,
  initiativeId: string,
  requestedIds: readonly string[],
  withLinks: boolean,
  /** Pour la comparaison (AS19) : les pages encore présentes. */
  { partial = false } = {},
): Promise<AssistantContext['chosenPages'] | null> {
  if (requestedIds.length === 0) return null;
  const rows = await tx
    .selectFrom('page')
    .select(['id', 'reference', 'title', 'content'])
    .where('initiative_id', '=', initiativeId)
    .where('id', 'in', [...requestedIds])
    .execute();
  const byId = new Map(rows.map((row) => [row.id, row]));
  const pageIds = partial ? requestedIds.filter((id) => byId.has(id)) : requestedIds;
  if (pageIds.some((id) => !byId.has(id))) return null;
  if (pageIds.length === 0) return [];

  const linked = async () => {
    const ids = [...pageIds];
    // Une seule transaction : les lectures se suivent.
    const needs = await tx
      .selectFrom('page_need as l')
      .innerJoin('need as n', 'n.id', 'l.need_id')
      .select(['l.page_id', 'n.reference'])
      .where('l.initiative_id', '=', initiativeId)
      .where('l.page_id', 'in', ids)
      .execute();
    const requirements = await tx
      .selectFrom('page_requirement as l')
      .innerJoin('requirement as r', 'r.id', 'l.requirement_id')
      .select(['l.page_id', 'r.reference'])
      .where('l.initiative_id', '=', initiativeId)
      .where('l.page_id', 'in', ids)
      .execute();
    const tickets = await tx
      .selectFrom('page_ticket as l')
      .innerJoin('ticket as t', 't.id', 'l.ticket_id')
      .select(['l.page_id', 't.reference'])
      .where('l.initiative_id', '=', initiativeId)
      .where('l.page_id', 'in', ids)
      .execute();
    const of = (list: { page_id: string; reference: string }[], pageId: string) =>
      list
        .filter((l) => l.page_id === pageId)
        .map((l) => l.reference)
        .sort();
    return (pageId: string) => ({ needs: of(needs, pageId), requirements: of(requirements, pageId), tickets: of(tickets, pageId) });
  };
  const linksOf = withLinks ? await linked() : null;

  return pageIds.map((id) => {
    const row = byId.get(id)!;
    return { reference: row.reference, title: row.title, content: row.content, links: linksOf ? linksOf(id) : null };
  });
}

/**
 * Droits de l'auteur, lus sous sa propre identité : membre de l'initiative avec
 * la permission `action`, compte actif (AS8, AS40 ; AO43 pour une séance).
 */
export async function authorAccess(tx: Tx, initiativeId: string, action: InitiativeAction = 'askAssistant'): Promise<AuthorAccess> {
  const { rows } = await sql<{ role: InitiativeRole | null; archived: boolean; active: boolean }>`
    SELECT current_initiative_role(${initiativeId}::uuid) AS role,
           initiative_is_archived(${initiativeId}::uuid) AS archived,
           current_user_is_active() AS active`.execute(tx);
  const row = rows[0];
  if (!row?.active) return 'accountDeactivated';
  return can(row.role, action, { archived: row.archived }) ? 'ok' : 'accessLost';
}
