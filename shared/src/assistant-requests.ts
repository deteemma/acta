// Demandes à l'assistant (spécification `.scratch/assistant/spec.md`, ADR-0022) :
// cycle de vie, file, délai, plafond des données lues. Règles écrites une seule
// fois ici, appliquées par l'API (traitement de fond) et affichées par le web.
import { z } from 'zod';
import type { AssistantChange } from './assistant-changes.js';
import { type Locale, LOCALES, translate } from './i18n.js';
import type { Screen } from './screens.js';
import type { ThemeNumber } from './themes.js';

/** Les sept usages du premier lot (AS10), codes de la spécification. */
export const ASSISTANT_USAGES = [
  'review_page',
  'next_steps',
  'prepare_workshop',
  'check_traceability',
  'draft_gherkin',
  'status_review',
  'free_question',
] as const;
export type AssistantUsage = (typeof ASSISTANT_USAGES)[number];

/** Un tour de séance de questionnement, là où il compte comme une demande en attente (AO40) ; pas un usage à lancer. */
export const QUESTIONING_SESSION_USAGE = 'questioning_session';

/** Usages sans élément choisi, posés depuis l'initiative : leurs demandes s'y rangent (AS10, AS22). */
export const USAGES_WITHOUT_ELEMENT = ['next_steps', 'status_review', 'free_question'] as const satisfies readonly AssistantUsage[];
export const isUsageWithoutElement = (usage: AssistantUsage): boolean => USAGES_WITHOUT_ELEMENT.some((u) => u === usage);

/**
 * Usages posés depuis une page, dans l'ordre de la fenêtre (ticket 08) : la page
 * est déjà choisie ; une seconde page peut s'ajouter pour la traçabilité (AS10).
 */
export const PAGE_USAGES = ['review_page', 'check_traceability'] as const satisfies readonly AssistantUsage[];
export type PageAssistantUsage = (typeof PAGE_USAGES)[number];
export const isPageUsage = (usage: AssistantUsage): usage is PageAssistantUsage => PAGE_USAGES.some((u) => u === usage);

/**
 * Usages posés depuis un ticket Action non fermé (AS10, AS22) : l'action est
 * déjà choisie, et c'est le seul élément.
 */
export const ACTION_USAGES = ['prepare_workshop'] as const satisfies readonly AssistantUsage[];
export type ActionAssistantUsage = (typeof ACTION_USAGES)[number];
export const isActionUsage = (usage: AssistantUsage): usage is ActionAssistantUsage => ACTION_USAGES.some((u) => u === usage);

/**
 * Usages posés depuis une exigence de solution fonctionnelle (AS10, AS22) :
 * l'exigence d'origine est déjà choisie, en premier, et l'avis s'y range ; deux
 * autres peuvent s'ajouter (ticket 08).
 */
export const REQUIREMENT_USAGES = ['draft_gherkin'] as const satisfies readonly AssistantUsage[];
export type RequirementAssistantUsage = (typeof REQUIREMENT_USAGES)[number];
export const isRequirementUsage = (usage: AssistantUsage): usage is RequirementAssistantUsage =>
  REQUIREMENT_USAGES.some((u) => u === usage);

/** De 1 à 3 exigences de solution fonctionnelles pour le brouillon Gherkin (AS10). */
export const GHERKIN_REQUIREMENT_COUNT = { min: 1, max: 3 } as const;

/**
 * Langue du brouillon pour une exigence : celle de sa fonctionnalité ; tant
 * qu'elle n'est pas fixée (ni scénario ni Contexte, D5), la langue d'ACTA de
 * l'auteur au moment de la demande (décision de la responsable du 29.11.2026).
 */
export const gherkinDraftLanguage = (featureLanguage: Locale | null, authorLocale: Locale): Locale =>
  featureLanguage ?? authorLocale;

/**
 * Les exigences choisies ont-elles toutes la langue de la première (AS29b) ?
 * Le brouillon n'a qu'une langue.
 */
export function sameGherkinLanguage(requirements: readonly { featureLanguage: Locale | null }[], authorLocale: Locale): boolean {
  const [first, ...others] = requirements.map((r) => gherkinDraftLanguage(r.featureLanguage, authorLocale));
  return others.every((language) => language === first);
}

/**
 * Usages déjà proposés : sans élément (tickets 12 et 14), sur une page
 * (ticket 15), sur une action (ticket 16) et sur une exigence (ticket 17).
 */
export const OFFERED_ASSISTANT_USAGES = [
  ...USAGES_WITHOUT_ELEMENT,
  ...PAGE_USAGES,
  ...ACTION_USAGES,
  ...REQUIREMENT_USAGES,
] as const satisfies readonly AssistantUsage[];
export type OfferedAssistantUsage = (typeof OFFERED_ASSISTANT_USAGES)[number];
export const isOfferedAssistantUsage = (usage: AssistantUsage): usage is OfferedAssistantUsage =>
  OFFERED_ASSISTANT_USAGES.some((offered) => offered === usage);

/** Nombre de pages choisies par usage (AS10) : une à relire ; une ou deux pour la traçabilité. */
export const PAGE_COUNT: Record<PageAssistantUsage, { min: number; max: number }> = {
  review_page: { min: 1, max: 1 },
  check_traceability: { min: 1, max: 2 },
};

/** « Réponse approfondie · conseillée pour cet usage » (AS10, ticket 08). */
export const isThoroughAdvised = (usage: AssistantUsage): boolean =>
  usage === 'check_traceability' || usage === 'draft_gherkin';

/** Pages jointes à une question libre : de zéro à deux, leur contenu seul (AS42). */
export const FREE_QUESTION_PAGE_COUNT = { min: 0, max: 2 } as const;

/** Usages où « Transmettre l'initiative » est au choix de l'auteur (AS41, AS42). */
export type InitiativeOptionalUsage = PageAssistantUsage | 'free_question';

/**
 * « Transmettre l'initiative » (AS41, AS42) : pour Relire une page et la
 * traçabilité, l'auteur peut ne transmettre que les pages choisies (et, pour la
 * traçabilité, les éléments qui leur sont liés), en bloc ; pour la question
 * libre, il peut joindre l'initiative, en bloc. Sans mémoire d'une demande à l'autre.
 */
export const initiativeIsOptional = (usage: AssistantUsage): usage is InitiativeOptionalUsage =>
  isPageUsage(usage) || usage === 'free_question';

/** Case cochée par défaut, sauf pour la question libre, qui ne transmet rien sans geste de l'auteur (AS41, AS42). */
export const defaultInitiativeSent = (usage: AssistantUsage): boolean => usage !== 'free_question';

/**
 * La demande lit-elle des données de l'initiative (AS14, AS42) ? Toujours, sauf
 * une question libre sans page jointe ni initiative : elle n'en transmet aucune (AS11).
 */
export const readsData = (request: { usage: AssistantUsage; elementIds: readonly string[]; initiativeSent: boolean }): boolean =>
  request.usage !== 'free_question' || request.initiativeSent || request.elementIds.length > 0;

/** Le référentiel BABOK s'ajoute à la partie commune pour ces trois usages (AS14). */
export const receivesBabok = (usage: AssistantUsage): boolean =>
  usage === 'next_steps' || usage === 'status_review' || usage === 'prepare_workshop';

/** Longueur maximale de la question libre (AS10). */
export const FREE_QUESTION_MAX_LENGTH = 2_000;

/** Au-delà, le compteur de la question libre passe en rouge (ticket 08). */
export const FREE_QUESTION_WARNING_LENGTH = 1_900;

/** Longueur de la question libre, un caractère hors du plan de base comptant pour un, comme en base. */
export const questionLength = (text: string): number => [...text].length;

/** Mode de réponse (AS12) : « Réponse rapide » par défaut, ou « Réponse approfondie ». */
export const ASSISTANT_MODES = ['quick', 'thorough'] as const;
export type AssistantMode = (typeof ASSISTANT_MODES)[number];
export const DEFAULT_ASSISTANT_MODE: AssistantMode = 'quick';

/** Statut d'une demande à l'assistant (AS2) : En attente, En cours, Répondue, Échouée, Annulée. */
export const ASSISTANT_REQUEST_STATUSES = ['pending', 'running', 'answered', 'failed', 'cancelled'] as const;
export type AssistantRequestStatus = (typeof ASSISTANT_REQUEST_STATUSES)[number];

/** Répondue, Échouée et Annulée sont définitives (AS2). */
export const isFinalStatus = (status: AssistantRequestStatus): boolean =>
  status === 'answered' || status === 'failed' || status === 'cancelled';

/** Statuts non terminés : En attente et En cours (AS2, AS3). */
export const UNFINISHED_STATUSES = ['pending', 'running'] as const satisfies readonly AssistantRequestStatus[];

/** L'auteur annule sa demande tant qu'elle n'est pas terminée (AS6). */
export const canCancel = (status: AssistantRequestStatus): boolean => !isFinalStatus(status);

/**
 * « Assistant momentanément indisponible : votre demande partira dès son retour. » :
 * sur une demande En attente, tant que Hermes est injoignable (AS38).
 */
export const showsAssistantUnavailable = (status: AssistantRequestStatus, hermesUnreachable: boolean): boolean =>
  status === 'pending' && hermesUnreachable;

/**
 * « Reposer la question » : sur une demande Échouée, une nouvelle demande, avec
 * le même usage et le même mode, modifiables avant l'envoi (AS7, AS12).
 */
export const canAskAgain = (status: AssistantRequestStatus): boolean => status === 'failed';

/**
 * « Reposer en précisant » : sur un avis, donc une demande Répondue, une nouvelle
 * demande pré-remplie, mode repris et modifiable (AS12, AS22).
 */
export const canRephrase = (status: AssistantRequestStatus): boolean => status === 'answered';

/** Statuts d'un avis qui peut être non lu : Répondue ou Échouée (AS23) ; jamais Annulée. */
export const UNREAD_STATUSES = ['answered', 'failed'] as const satisfies readonly AssistantRequestStatus[];
export type UnreadStatus = (typeof UNREAD_STATUSES)[number];
export const hasUnreadStatus = (status: AssistantRequestStatus): status is UnreadStatus =>
  UNREAD_STATUSES.some((s) => s === status);

/**
 * Avis non lu (AS23) : une demande Répondue ou Échouée que l'auteur n'a pas encore
 * ouverte ; ouvrir sa carte la marque comme lue (`openedAt`, posée par la base).
 */
export const isUnread = (request: { status: AssistantRequestStatus; openedAt: string | null }): boolean =>
  hasUnreadStatus(request.status) && request.openedAt === null;

/**
 * L'auteur efface sa demande à tout statut, définitivement (AS9) ; une demande
 * non terminée est d'abord annulée, pour que le travail s'arrête chez Hermes.
 */
export const erasingCancelsFirst = (status: AssistantRequestStatus): boolean => !isFinalStatus(status);

/**
 * Les six raisons d'échec (AS7) : délai dépassé ; assistant indisponible ;
 * l'assistant n'a pas pu répondre ; données trop volumineuses ; l'élément choisi
 * n'existe plus ; l'élément choisi ne convient plus à cet usage.
 */
export const ASSISTANT_FAILURE_REASONS = [
  'timeout',
  'unavailable',
  'noAnswer',
  'dataTooLarge',
  'elementGone',
  'elementUnsuitable',
] as const;
export type AssistantFailureReason = (typeof ASSISTANT_FAILURE_REASONS)[number];

/** Raisons d'une annulation (AS6, AS8) : par l'auteur, perte d'accès, compte désactivé. */
export const ASSISTANT_CANCELLATION_REASONS = ['byAuthor', 'accessLost', 'accountDeactivated'] as const;
export type AssistantCancellationReason = (typeof ASSISTANT_CANCELLATION_REASONS)[number];

/**
 * Nouvelle demande (AS12) : l'usage et le mode, « Réponse rapide » par défaut ;
 * la question libre porte son texte, de 2 000 caractères au plus (AS10), et elle seule.
 */
export const createAssistantRequestSchema = z
  .object({
    usage: z.enum(OFFERED_ASSISTANT_USAGES),
    mode: z.enum(ASSISTANT_MODES).default(DEFAULT_ASSISTANT_MODE),
    /** Langue d'ACTA de l'auteur, celle de l'interface au moment de la demande (AS18, AS28). */
    locale: z.enum(LOCALES),
    question: z.string().optional(),
    /**
     * Élément choisi (AS10) : pour une page, la page d'où part la demande en
     * premier, où l'avis se range (décision du 26.11.2026), puis la seconde page.
     */
    elementIds: z.array(z.uuid()).default([]),
    /**
     * « Transmettre l'initiative » (AS41, AS42) : faux seulement pour Relire une
     * page, la traçabilité et la question libre ; par défaut, faux pour la seule
     * question libre (defaultInitiativeSent).
     */
    initiativeSent: z.boolean().optional(),
    /**
     * Question libre posée depuis une page, cette page jointe en premier : la
     * demande se range sur elle ; sinon sur l'initiative (AS42).
     */
    placedOnPage: z.boolean().default(false),
  })
  .superRefine(({ usage, question, elementIds, initiativeSent, placedOnPage }, ctx) => {
    if (initiativeSent === false && !initiativeIsOptional(usage)) {
      ctx.addIssue({ code: 'custom', path: ['initiativeSent'], message: 'initiative toujours transmise pour cet usage' });
    }
    if (placedOnPage && (usage !== 'free_question' || elementIds.length === 0)) {
      ctx.addIssue({ code: 'custom', path: ['placedOnPage'], message: 'question libre avec la page d’origine jointe' });
    }
    if (isPageUsage(usage) || usage === 'free_question') {
      const { min, max } = usage === 'free_question' ? FREE_QUESTION_PAGE_COUNT : PAGE_COUNT[usage];
      if (elementIds.length < min || elementIds.length > max) {
        ctx.addIssue({ code: 'custom', path: ['elementIds'], message: `de ${min} à ${max} pages` });
      } else if (new Set(elementIds).size !== elementIds.length) {
        ctx.addIssue({ code: 'custom', path: ['elementIds'], message: 'pages distinctes' });
      }
    } else if (isActionUsage(usage)) {
      if (elementIds.length !== 1) ctx.addIssue({ code: 'custom', path: ['elementIds'], message: 'une action' });
    } else if (isRequirementUsage(usage)) {
      const { min, max } = GHERKIN_REQUIREMENT_COUNT;
      if (elementIds.length < min || elementIds.length > max) {
        ctx.addIssue({ code: 'custom', path: ['elementIds'], message: `de ${min} à ${max} exigences` });
      } else if (new Set(elementIds).size !== elementIds.length) {
        ctx.addIssue({ code: 'custom', path: ['elementIds'], message: 'exigences distinctes' });
      }
    } else if (elementIds.length > 0) {
      ctx.addIssue({ code: 'custom', path: ['elementIds'], message: 'aucun élément pour cet usage' });
    }
    if (usage !== 'free_question') {
      if (question !== undefined) ctx.addIssue({ code: 'custom', path: ['question'], message: 'question réservée à la question libre' });
      return;
    }
    if (!question?.trim()) ctx.addIssue({ code: 'custom', path: ['question'], message: 'question obligatoire' });
    else if (questionLength(question) > FREE_QUESTION_MAX_LENGTH) {
      ctx.addIssue({ code: 'custom', path: ['question'], message: `${FREE_QUESTION_MAX_LENGTH} caractères au plus` });
    }
  })
  .transform((request) => ({ ...request, initiativeSent: request.initiativeSent ?? defaultInitiativeSent(request.usage) }));
export type CreateAssistantRequestInput = z.input<typeof createAssistantRequestSchema>;
/** Demande validée, mode par défaut appliqué. */
export type CreateAssistantRequest = z.output<typeof createAssistantRequestSchema>;

/** Demande à l'assistant, telle que son auteur la voit (seul à la voir, AS9). */
export interface AssistantRequestDto {
  id: string;
  initiativeId: string;
  usage: AssistantUsage;
  /** Élément choisi, dans l'ordre de la demande ; vide sans élément. */
  elementIds: string[];
  /** Références de l'élément choisi, écrites par la base à la création (P-003…). */
  elementReferences: string[];
  mode: AssistantMode;
  /** L'initiative est transmise (AS41, AS42) ; faux seulement pour Relire une page, la traçabilité et la question libre. */
  initiativeSent: boolean;
  /** Question libre posée depuis la page jointe en premier, où elle se range (AS42) ; faux sinon. */
  placedOnPage: boolean;
  /** Texte de la question libre ; null pour les autres usages. */
  question: string | null;
  status: AssistantRequestStatus;
  createdAt: string;
  /** Date de lecture : passage En cours (AS17). */
  readAt: string | null;
  finishedAt: string | null;
  /** Délai applicable, noté au passage En cours (AS5). */
  timeoutMinutes: number | null;
  /** Texte de l'avis, en Markdown (AS27). */
  advice: string | null;
  failureReason: AssistantFailureReason | null;
  cancellationReason: AssistantCancellationReason | null;
  /** Date d'ouverture de la carte par l'auteur (AS23, isUnread) ; null tant qu'il ne l'a pas ouverte. */
  openedAt: string | null;
  /** En attente : nombre de demandes arrivées avant elle (AS4) ; null sinon. */
  queueAhead: number | null;
  /**
   * En attente alors que Hermes est injoignable : « Assistant momentanément
   * indisponible : votre demande partira dès son retour. » (AS38) ; faux sinon.
   */
  assistantUnavailable: boolean;
  /**
   * Répondue : éléments transmis modifiés, ajoutés ou supprimés depuis la date de
   * lecture (AS19, assistantChangesText) ; vide sans changement, pour la question
   * libre qui ne transmet rien (AS11) et pour les autres statuts.
   */
  changes: AssistantChange[];
}

/**
 * Refus de la création d'une demande, renvoyés par l'API (`refusal`) :
 * - `dataTooLarge` : l'estimation des données lues dépasse le plafond (AS20) ;
 * - `unfinished` : l'auteur a déjà une demande non terminée (AS3), décrite par UnfinishedRequestBody.
 */
export const ASSISTANT_REFUSALS = ['dataTooLarge', 'unfinished'] as const;
export type AssistantRefusal = (typeof ASSISTANT_REFUSALS)[number];
export const isAssistantRefusal = (value: unknown): value is AssistantRefusal =>
  ASSISTANT_REFUSALS.some((r) => r === value);

/**
 * Fil de l'assistant de l'initiative (AS22) : toutes les demandes de l'auteur sur
 * elle, avec ou sans élément, de la plus ancienne à la plus récente.
 */
export function threadRequests(requests: readonly AssistantRequestDto[]): AssistantRequestDto[] {
  return [...requests].sort((a, b) => (a.createdAt < b.createdAt ? -1 : a.createdAt > b.createdAt ? 1 : a.id < b.id ? -1 : 1));
}

/**
 * Confirmation de « Effacer toutes mes demandes de cette initiative » (ticket 08),
 * avec le nombre de demandes ; au singulier pour une seule.
 */
export function eraseAllConfirmMessage(locale: Locale, count: number): string {
  return count === 1
    ? translate(locale, 'assistant.eraseAllConfirmOne')
    : translate(locale, 'assistant.eraseAllConfirm', { n: count });
}

/**
 * Avis non lu de l'auteur, toutes initiatives confondues, pour le compteur global
 * et son menu (AS23 ; ticket 08, complément du 27.11.2026). Seulement sur une
 * initiative dont il est encore membre : une demande qu'il ne voit plus ne compte pas.
 */
export interface UnreadAdviceDto {
  id: string;
  initiative: { id: string; code: string; name: string };
  usage: AssistantUsage;
  elementIds: string[];
  elementReferences: string[];
  /** Question libre rangée sur la page jointe en premier (AS42). */
  placedOnPage: boolean;
  status: UnreadStatus;
  failureReason: AssistantFailureReason | null;
  createdAt: string;
  /**
   * L'élément où la demande se range existe encore (page, action, exigence) ;
   * toujours vrai sans élément. Faux : la demande ne se voit plus que dans le fil.
   */
  elementExists: boolean;
}

/** Tour de séance de questionnement non lu de l'auteur (AO40), compté avec ses avis non lus. */
export interface UnreadTurnDto {
  id: string;
  initiative: { id: string; code: string; name: string };
  /** Thème de la séance. */
  theme: ThemeNumber;
  /** Séance terminée, à ouvrir par son identifiant : le tour non lu est sa conclusion (AO44). Absent pour la séance ouverte. */
  endedSessionId?: string;
  status: UnreadStatus;
  failureReason: AssistantFailureReason | null;
  createdAt: string;
}

/** Ce que réunit le menu du compteur : un avis non lu, ou un tour de séance non lu (AO40). */
export type UnreadItem = UnreadAdviceDto | UnreadTurnDto;
export const isUnreadTurn = (item: UnreadItem): item is UnreadTurnDto => 'theme' in item;

/** Réponse du compteur global : les avis et tours non lus, et si l'auteur en attend encore un (relecture plus fréquente). */
export interface UnreadAdviceListDto {
  unread: UnreadAdviceDto[];
  /** À part des avis : un client plus ancien les ignore sans se tromper. */
  turns: UnreadTurnDto[];
  hasUnfinished: boolean;
}

/**
 * Menu du compteur (ticket 08, complément du 27.11.2026) : avis non lus regroupés
 * par initiative, du plus récent au plus ancien ; l'initiative de l'avis le plus
 * récent en tête.
 */
export function unreadByInitiative<T extends UnreadItem>(
  list: readonly T[],
): { initiative: UnreadItem['initiative']; requests: T[] }[] {
  const newestFirst = [...list].sort((a, b) => (a.createdAt < b.createdAt ? 1 : a.createdAt > b.createdAt ? -1 : 0));
  const groups = new Map<string, { initiative: UnreadItem['initiative']; requests: T[] }>();
  for (const request of newestFirst) {
    const group = groups.get(request.initiative.id) ?? { initiative: request.initiative, requests: [] };
    group.requests.push(request);
    groups.set(request.initiative.id, group);
  }
  return [...groups.values()];
}

/**
 * Où s'ouvre un avis non lu choisi dans le menu (ticket 08) : là où la demande se
 * range, l'onglet « Assistant » de l'élément d'origine (le premier choisi), sinon
 * le fil de l'initiative ; le fil aussi quand l'élément n'existe plus. Un tour de
 * séance ouvre le panneau, sur l'écran de son thème (AO40).
 */
export function unreadDestination(request: UnreadItem): Screen {
  const initiativeId = request.initiative.id;
  if (isUnreadTurn(request)) return { kind: 'theme', initiativeId, theme: request.theme, session: request.endedSessionId ?? true };
  const first = request.elementIds[0];
  if (first && request.elementExists) {
    switch (placedOn(request)) {
      case 'page':
        return { kind: 'page', initiativeId, pageId: first, tab: 'assistant' };
      case 'ticket':
        return { kind: 'ticket', initiativeId, ticketId: first, tab: 'assistant' };
      case 'requirement':
        return { kind: 'requirement', initiativeId, requirementId: first, tab: 'assistant' };
      case null:
        break;
    }
  }
  return { kind: 'assistantThread', initiativeId };
}

/**
 * Élément où se range une demande, le premier choisi (AS22) : une page, une
 * action (ticket) ou une exigence ; la page jointe en premier pour une question
 * libre posée depuis elle (AS42) ; null pour les demandes rangées sur l'initiative.
 */
export function placedOn({ usage, placedOnPage }: { usage: AssistantUsage; placedOnPage: boolean }): 'page' | 'ticket' | 'requirement' | null {
  if (isPageUsage(usage) || (usage === 'free_question' && placedOnPage)) return 'page';
  if (isActionUsage(usage)) return 'ticket';
  if (isRequirementUsage(usage)) return 'requirement';
  return null;
}

/** « Aucun avis non lu », « 1 avis non lu », « 3 avis non lus » (ticket 08). */
export function unreadCountText(locale: Locale, count: number): string {
  if (count === 0) return translate(locale, 'assistant.unreadNone');
  if (count === 1) return translate(locale, 'assistant.unreadOne');
  return translate(locale, 'assistant.unreadMany', { n: count });
}

/**
 * Demandes rangées sur l'initiative : celles sans élément (AS22), dont la
 * question libre posée ailleurs que depuis une page, même avec des pages jointes (AS42).
 */
export function requestsOnInitiative(requests: readonly AssistantRequestDto[]): AssistantRequestDto[] {
  return requests.filter((r) => placedOn(r) === null);
}

/**
 * Demandes rangées sur une page : celles parties d'elle. Une traçabilité sur deux
 * pages se range seulement sur la page d'où elle est partie, la première choisie
 * (décision de la responsable du 26.11.2026) ; une question libre, sur la page
 * d'où elle est partie, si elle y est restée jointe (AS42).
 */
export function requestsOnPage(requests: readonly AssistantRequestDto[], pageId: string): AssistantRequestDto[] {
  return requests.filter((r) => placedOn(r) === 'page' && r.elementIds[0] === pageId);
}

/** Demandes rangées sur une action : celles qui préparent son atelier (AS22). */
export function requestsOnAction(requests: readonly AssistantRequestDto[], ticketId: string): AssistantRequestDto[] {
  return requests.filter((r) => isActionUsage(r.usage) && r.elementIds[0] === ticketId);
}

/**
 * Demandes rangées sur une exigence : les brouillons Gherkin partis d'elle. Un
 * brouillon sur plusieurs exigences se range seulement sur l'exigence d'où il
 * est parti, la première choisie (décision de la responsable du 26.11.2026).
 */
export function requestsOnRequirement(requests: readonly AssistantRequestDto[], requirementId: string): AssistantRequestDto[] {
  return requests.filter((r) => isRequirementUsage(r.usage) && r.elementIds[0] === requirementId);
}

/** La demande, telle qu'elle partirait, respecte-t-elle les règles de création (AS10, AS11) ? */
export const isValidAssistantRequest = (input: CreateAssistantRequestInput): boolean =>
  createAssistantRequestSchema.safeParse(input).success;

/** Corps du refus `unfinished` : la demande non terminée, pour la nommer. */
export interface UnfinishedRequestBody {
  refusal: 'unfinished';
  /** Usage de la demande qui bloque, ou une séance de questionnement dont un tour attend (AO40). */
  usage: AssistantUsage | typeof QUESTIONING_SESSION_USAGE;
  status: AssistantRequestStatus;
}

/** Paramètres de l'assistant (AS32), modifiables par l'administrateur au ticket 21. */
export interface AssistantSettings {
  /** Demandes traitées en même temps. */
  concurrency: number;
  quickTimeoutMinutes: number;
  thoroughTimeoutMinutes: number;
  /** Taille maximale des données lues, en tokens estimés (AS21). */
  maxDataTokens: number;
}

/** Valeurs de départ (AS32), reprises par la migration 0038. */
export const ASSISTANT_SETTINGS_DEFAULTS: AssistantSettings = {
  concurrency: 1,
  quickTimeoutMinutes: 20,
  thoroughTimeoutMinutes: 60,
  maxDataTokens: 16_000,
};

/** Délai maximal du mode, celui en vigueur au passage En cours (AS5). */
export function applicableTimeoutMinutes(mode: AssistantMode, settings: AssistantSettings): number {
  return mode === 'quick' ? settings.quickTimeoutMinutes : settings.thoroughTimeoutMinutes;
}

/** Une demande En cours dépasse son délai : elle devient Échouée, « délai dépassé » (AS5). */
export function isTimedOut(readAt: string | Date, timeoutMinutes: number, now: Date): boolean {
  return now.getTime() - new Date(readAt).getTime() > timeoutMinutes * 60_000;
}

/** État d'un travail Hermes tel que `GET /v1/runs/{id}` le renvoie ; null si le travail est introuvable. */
export interface HermesRun {
  status: string;
  output?: unknown;
  error?: unknown;
}

export type RunOutcome =
  | { kind: 'running' }
  | { kind: 'answered'; advice: string }
  | { kind: 'failed'; reason: AssistantFailureReason };

const RUN_NOT_FINISHED = new Set(['started', 'queued', 'running', 'stopping']);

/** Texte de la réponse : une chaîne, ou des morceaux `{ text }` / `{ content }` mis bout à bout. */
function outputText(output: unknown): string {
  if (typeof output === 'string') return output;
  if (Array.isArray(output)) return output.map(outputText).join('');
  if (output && typeof output === 'object') {
    const { text, content } = output as { text?: unknown; content?: unknown };
    return outputText(text ?? content);
  }
  return '';
}

/**
 * Suite à donner à l'état d'un travail Hermes (AS37, AS38) : rien tant qu'il
 * tourne ; Répondue avec un texte ; « l'assistant n'a pas pu répondre » pour une
 * réponse vide ou en erreur ; « assistant indisponible » pour un travail perdu
 * (interrompu, inconnu après un redémarrage, arrêté hors d'ACTA, introuvable).
 */
export function runOutcome(run: HermesRun | null): RunOutcome {
  if (!run) return { kind: 'failed', reason: 'unavailable' };
  if (RUN_NOT_FINISHED.has(run.status)) return { kind: 'running' };
  if (run.status === 'completed') {
    const advice = outputText(run.output);
    return advice.trim() ? { kind: 'answered', advice } : { kind: 'failed', reason: 'noAnswer' };
  }
  if (run.status === 'failed') return { kind: 'failed', reason: 'noAnswer' };
  return { kind: 'failed', reason: 'unavailable' };
}

/** Position dans la file (AS4) : nombre de demandes En attente arrivées avant la sienne. */
export function queuePositionMessage(locale: Locale, ahead: number): string {
  if (ahead === 0) return translate(locale, 'assistant.queue.next');
  if (ahead === 1) return translate(locale, 'assistant.queue.one');
  return translate(locale, 'assistant.queue.many', { n: ahead });
}

/** Nombre de demandes En attente à faire passer En cours, dans la limite du parallélisme (AS4). */
export function freeSlots(concurrency: number, running: number): number {
  return Math.max(0, concurrency - running);
}

/**
 * Estimation de la taille des données lues, en tokens (AS21) : nombre de
 * caractères divisé par 3, arrondi au supérieur. Utilisée à la création et au
 * passage En cours ; le compte porte sur les données lues seules, sans les instructions.
 */
export function estimateTokens(data: string): number {
  return Math.ceil([...data].length / 3);
}

/** Données lues au-delà du plafond (AS20) : refus à la création, Échouée au passage En cours. */
export function exceedsDataLimit(data: string, maxTokens: number): boolean {
  return estimateTokens(data) > maxTokens;
}
