// Thèmes du Parcours de l'initiative (spécification « thèmes », TH1 à TH11) :
// les huit thèmes livrés avec ACTA, et ce que chacun contient. Fonctions pures,
// utilisées par le web ; le mobile ne s'en sert pas.
import { type Locale, pluralForm, translate } from './i18n.js';
import { isOfferedPageTemplate, type PageTemplateDto } from './page-templates.js';
import type { PageRow } from './pages.js';
import { type DeliveredTicketType, isDeliveredTicketType, TICKET_TYPES, type TicketType } from './ticket-type-catalog.js';

/** Numéro d'un thème, dans l'ordre du Parcours (TH1). */
export type ThemeNumber = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

/** Sortes d'éléments qu'un thème liste et compte. */
export type ThemeElementKind =
  | 'action'
  | 'stakeholder'
  | 'question'
  | 'need'
  | 'risk'
  | 'requirement'
  | 'scenario'
  | 'decision'
  | 'changeRequest'
  | 'epic'
  | 'otherTicket'
  | 'page';

export interface ThemeDefinition {
  number: ThemeNumber;
  /** Tâches BABOK du thème : chacune n'appartient qu'à lui (TH4). */
  taskIds: readonly string[];
  /** Sortes d'éléments, dans l'ordre d'affichage (TH1). */
  kinds: readonly ThemeElementKind[];
  /**
   * L'approche adaptative change la manière de travailler dans ce thème
   * (06-textes-des-themes, règle 2) : son texte est suivi de la phrase
   * « En approche adaptative… » (`theme.adaptive.{n}`).
   */
  adaptive?: true;
}

/** Les huit thèmes, dans l'ordre (TH1) ; leur nom est dans i18n.ts (`theme.name.{n}`). */
const THEMES = [
  { number: 1, taskIds: ['3.1', '3.3', '3.4'], kinds: ['action', 'page'] },
  { number: 2, taskIds: ['3.2', '4.5'], kinds: ['stakeholder', 'action', 'page'] },
  { number: 3, taskIds: ['4.1', '4.2', '4.3', '4.4'], kinds: ['question', 'action', 'page'], adaptive: true },
  { number: 4, taskIds: ['6.1', '6.2', '6.3', '6.4'], kinds: ['need', 'risk', 'action', 'page'] },
  { number: 5, taskIds: ['5.1', '5.2', '7.1', '7.4'], kinds: ['requirement', 'scenario', 'action', 'page'], adaptive: true },
  {
    number: 6,
    taskIds: ['5.3', '5.4', '5.5', '7.2', '7.3'],
    kinds: ['requirement', 'decision', 'changeRequest', 'action', 'page'],
    adaptive: true,
  },
  { number: 7, taskIds: ['7.5', '7.6'], kinds: ['decision', 'action', 'page'] },
  { number: 8, taskIds: ['3.5', '8.1', '8.2', '8.3', '8.4', '8.5'], kinds: ['action', 'page'], adaptive: true },
] as const satisfies readonly ThemeDefinition[];
export const JOURNEY_THEMES: readonly ThemeDefinition[] = THEMES;

/** Thème qui a la phrase « En approche adaptative… » : le typage exige son texte `theme.adaptive.{n}`. */
type AdaptiveTheme = Extract<(typeof THEMES)[number], { adaptive: true }>['number'];

/** Vrai pour un numéro de thème du Parcours (1 à 8). */
export const isThemeNumber = (value: number): value is ThemeNumber => JOURNEY_THEMES.some((theme) => theme.number === value);

/** Définition d'un thème à partir de son numéro. */
export function themeDefinition(theme: ThemeNumber): ThemeDefinition {
  const definition = JOURNEY_THEMES.find((t) => t.number === theme);
  if (!definition) throw new Error(`Thème inconnu : ${theme}`);
  return definition;
}

/** Thème d'une tâche BABOK ; null si elle n'est d'aucun thème (TH4). */
export function themeOfTask(taskId: string | null | undefined): ThemeNumber | null {
  return JOURNEY_THEMES.find((theme) => taskId != null && theme.taskIds.includes(taskId))?.number ?? null;
}

/** « Hors des thèmes » (TH7) : ce qui n'appartient à aucun des huit thèmes. */
export const OUTSIDE_THEMES = 'outside';
/** Où se range un élément : un thème, ou « Hors des thèmes ». */
export type ThemePlace = ThemeNumber | typeof OUTSIDE_THEMES;

/** Sortes d'éléments de « Hors des thèmes », dans l'ordre d'affichage (TH25). */
export const OUTSIDE_THEMES_KINDS: readonly ThemeElementKind[] = ['epic', 'otherTicket', 'page'];

/** Sorte d'élément de chaque type de ticket livré ; un type ajouté est un « autre ticket ». */
const KIND_OF_DELIVERED_TICKET_TYPE = {
  action: 'action',
  question: 'question',
  decision: 'decision',
  risk: 'risk',
  change_request: 'changeRequest',
  epic: 'epic',
} as const satisfies Record<DeliveredTicketType, ThemeElementKind>;

/** Sorte d'élément d'un ticket : son type livré, ou « autre ticket » pour un type ajouté par l'administration. */
export function themeElementKindOfTicketType(type: TicketType): Exclude<ThemeElementKind, 'page'> {
  return isDeliveredTicketType(type) ? KIND_OF_DELIVERED_TICKET_TYPE[type] : 'otherTicket';
}

/** Type de ticket d'une sorte d'élément ; null pour une sorte qui n'est pas un ticket livré (« autre ticket » compris). */
export function ticketTypeOfThemeElementKind(kind: ThemeElementKind): DeliveredTicketType | null {
  return TICKET_TYPES.find((type) => KIND_OF_DELIVERED_TICKET_TYPE[type] === kind) ?? null;
}

/** Ce qui range une page : la tâche et le modèle reçus à sa création, figés ensuite (PageDto). */
export type PageThemeSource = Pick<PageRow, 'taskId' | 'templateId'>;

/**
 * Élément d'une initiative, tel que le module le lit pour le ranger : une action
 * par sa tâche ; une page par sa tâche et son modèle ; les autres objets par leur seule sorte.
 */
export type ThemeElement =
  | { kind: 'action'; taskId: string }
  | ({ kind: 'page' } & PageThemeSource)
  | { kind: Exclude<ThemeElementKind, 'action' | 'page'> };

/** Modèle livré « Conception » (tâche 5.1, migration 0026) : seule exception, rangé au thème 7 (TH6, TH8). */
export const DESIGN_PAGE_TEMPLATE_ID = '5f1e2d3c-0028-4a00-8000-000000000008';
const DESIGN_THEME: ThemeNumber = 7;

/**
 * Thème d'une tâche et d'un modèle de page : celui de la tâche, sauf pour « Conception ».
 * Sert au modèle (proposé dans le thème) comme à la page qui en vient (rangée dans le thème).
 */
function themeOfTaskAndTemplate({ taskId, templateId }: PageThemeSource): ThemeNumber | null {
  return templateId === DESIGN_PAGE_TEMPLATE_ID ? DESIGN_THEME : themeOfTask(taskId);
}

/** Thèmes d'un élément (TH4 à TH7) ; un élément visible dans deux thèmes est le même, dans les deux. */
export function themePlacesOf(element: ThemeElement): ThemePlace[] {
  if (element.kind === 'action') {
    const theme = themeOfTask(element.taskId);
    return theme === null ? [] : [theme];
  }
  if (element.kind === 'page') return [themeOfTaskAndTemplate(element) ?? OUTSIDE_THEMES];
  if (OUTSIDE_THEMES_KINDS.includes(element.kind)) return [OUTSIDE_THEMES];
  return JOURNEY_THEMES.filter((theme) => theme.kinds.includes(element.kind)).map((theme) => theme.number);
}

/**
 * Ce que le module lit d'une initiative pour remplir ses thèmes : toutes ses
 * listes, tickets ouverts et fermés compris (TH11). La tâche d'une action vient
 * de la liste des actions, qui doit contenir toutes les actions de `tickets` :
 * une action qui y manquerait ne serait rangée dans aucun thème. La tâche et le
 * modèle d'une page viennent de la liste des pages (figés à sa création).
 *
 * Les éléments sont rendus tels que fournis (générique `D`), pour que l'écran
 * d'un thème affiche leur référence, leur titre et leur statut.
 */
export interface ThemeSourceData {
  stakeholders: readonly { id: string }[];
  needs: readonly { id: string }[];
  requirements: readonly { id: string }[];
  scenarios: readonly { id: string }[];
  tickets: readonly { id: string; type: TicketType }[];
  actions: readonly { id: string; taskId: string }[];
  pages: readonly ({ id: string } & PageThemeSource)[];
}

type TicketItem<D extends ThemeSourceData> = D['tickets'][number];
/** Élément listé pour chaque sorte : l'objet tel que l'initiative l'a fourni. */
interface ThemeItems<D extends ThemeSourceData> {
  action: TicketItem<D>;
  stakeholder: D['stakeholders'][number];
  question: TicketItem<D>;
  need: D['needs'][number];
  risk: TicketItem<D>;
  requirement: D['requirements'][number];
  scenario: D['scenarios'][number];
  decision: TicketItem<D>;
  changeRequest: TicketItem<D>;
  epic: TicketItem<D>;
  otherTicket: TicketItem<D>;
  page: D['pages'][number];
}

/** Une sorte d'élément d'un thème, et ses éléments dans l'ordre de l'initiative. */
export type ThemeGroup<D extends ThemeSourceData = ThemeSourceData> = {
  [K in ThemeElementKind]: { kind: K; items: ThemeItems<D>[K][] };
}[ThemeElementKind];

/** Contenu d'un thème ou de « Hors des thèmes » : une liste par sorte, dans l'ordre d'affichage, vide comprise. */
export interface ThemeContent<D extends ThemeSourceData = ThemeSourceData> {
  place: ThemePlace;
  groups: ThemeGroup<D>[];
}

/** Les huit thèmes puis « Hors des thèmes », avec leurs éléments, tous statuts confondus (TH10, TH11). */
export function themeContents<D extends ThemeSourceData>(data: D): ThemeContent<D>[] {
  const taskOfAction = new Map(data.actions.map((action) => [action.id, action.taskId]));
  const isIn = (place: ThemePlace, element: ThemeElement) => themePlacesOf(element).includes(place);
  const ticketsIn = (place: ThemePlace, kind: ThemeElementKind) =>
    data.tickets.filter((ticket) => {
      if (themeElementKindOfTicketType(ticket.type) !== kind) return false;
      if (kind !== 'action') return true;
      const taskId = taskOfAction.get(ticket.id);
      return taskId !== undefined && isIn(place, { kind: 'action', taskId });
    });
  const group = (place: ThemePlace, kind: ThemeElementKind): ThemeGroup<D> => {
    switch (kind) {
      case 'stakeholder':
        return { kind, items: [...data.stakeholders] };
      case 'need':
        return { kind, items: [...data.needs] };
      case 'requirement':
        return { kind, items: [...data.requirements] };
      case 'scenario':
        return { kind, items: [...data.scenarios] };
      case 'page':
        return { kind, items: data.pages.filter((page) => isIn(place, { kind: 'page', ...page })) };
      default:
        return { kind, items: ticketsIn(place, kind) };
    }
  };
  const places: { place: ThemePlace; kinds: readonly ThemeElementKind[] }[] = [
    ...JOURNEY_THEMES.map((theme) => ({ place: theme.number, kinds: theme.kinds })),
    { place: OUTSIDE_THEMES, kinds: OUTSIDE_THEMES_KINDS },
  ];
  return places.map(({ place, kinds }) => ({ place, groups: kinds.map((kind) => group(place, kind)) }));
}

/** Un thème est utilisé dès qu'il contient un élément, quel qu'en soit le statut (TH10). */
export const isThemeUsed = (content: Pick<ThemeContent, 'groups'>): boolean =>
  content.groups.some((group) => group.items.length > 0);

const hasAdaptiveSentence = (place: ThemePlace): place is AdaptiveTheme =>
  place !== OUTSIDE_THEMES && themeDefinition(place).adaptive === true;

/**
 * « Ce qui est attendu de vous » (TH20, TH40), ou « Ce que vous trouvez ici » pour
 * « Hors des thèmes » (TH25) : le texte, suivi dans le même paragraphe de la phrase
 * « En approche adaptative… » aux thèmes 3, 5, 6 et 8, la même pour toutes les initiatives (TH37).
 */
export function themeExpectedText(locale: Locale, place: ThemePlace): string {
  const text = translate(locale, `theme.expected.${place}`);
  return hasAdaptiveSentence(place) ? `${text} ${translate(locale, `theme.adaptive.${place}`)}` : text;
}

/** Thèmes voisins, en bas de l'écran d'un thème (TH24) : ni précédent au thème 1, ni suivant au thème 8. */
export function themeNeighbors(theme: ThemeNumber): { previous: ThemeNumber | null; next: ThemeNumber | null } {
  const index = JOURNEY_THEMES.indexOf(themeDefinition(theme));
  return { previous: JOURNEY_THEMES[index - 1]?.number ?? null, next: JOURNEY_THEMES[index + 1]?.number ?? null };
}

/** Nom d'un thème, ou de « Hors des thèmes », dans la langue de l'interface (TH1). */
export const themeName = (locale: Locale, place: ThemePlace): string => translate(locale, `theme.name.${place}`);

/**
 * Nombres d'un thème (TH11, TH42) : un par sorte non vide, dans l'ordre d'affichage
 * du thème, ex. « 6 parties prenantes · 4 actions · 1 page » ; vide pour un thème non utilisé.
 */
export function themeCountsLabel(locale: Locale, content: Pick<ThemeContent, 'groups'>): string {
  return content.groups
    .filter((group) => group.items.length > 0)
    .map(({ kind, items }) =>
      translate(locale, `theme.count.${kind}.${pluralForm(locale, items.length)}`, { count: items.length }),
    )
    .join(' · ');
}

/** Ce que crée « Ajouter » dans la section d'une sorte (TH23, TH25). */
export type ThemeAddition =
  /** Une action dont la tâche ne se choisit que parmi celles du thème. */
  | { create: 'action'; taskIds: readonly string[] }
  /** Un ticket dont le type est déjà choisi. */
  | { create: 'ticket'; type: DeliveredTicketType }
  /** La fenêtre habituelle. */
  | { create: 'stakeholder' | 'need' | 'requirement' }
  /** Une page vierge, depuis « Hors des thèmes » seulement. */
  | { create: 'blankPage' };

/**
 * « Ajouter » d'une section (TH22, TH23, TH25), sans les droits (TH28) ; null sans
 * bouton : scénario Gherkin (il s'ajoute dans son exigence), autre ticket (il se
 * crée depuis Tickets), page d'un thème (ses modèles proposés à la place, TH8).
 */
export function themeAddition(place: ThemePlace, kind: ThemeElementKind): ThemeAddition | null {
  switch (kind) {
    case 'action':
      return place === OUTSIDE_THEMES ? null : { create: 'action', taskIds: themeDefinition(place).taskIds };
    case 'stakeholder':
    case 'need':
    case 'requirement':
      return { create: kind };
    case 'page':
      return place === OUTSIDE_THEMES ? { create: 'blankPage' } : null;
    default: {
      const type = ticketTypeOfThemeElementKind(kind);
      return type ? { create: 'ticket', type } : null;
    }
  }
}

/**
 * Modèles proposés dans un thème (TH8) : les modèles actifs dont la tâche est du
 * thème, livrés ou ajoutés ; « Conception » au thème 7. Aucun n'est obligatoire.
 */
export function suggestedPageTemplates<T extends Pick<PageTemplateDto, 'id' | 'taskId' | 'active'>>(
  theme: ThemeNumber,
  templates: readonly T[],
): T[] {
  return templates.filter((t) => isOfferedPageTemplate(t) && themeOfTaskAndTemplate({ taskId: t.taskId, templateId: t.id }) === theme);
}
