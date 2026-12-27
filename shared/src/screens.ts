// Écrans et leur adresse (tickets 17 et 22, décision 13 ; navigation par
// arborescence, ADR-0021, N12) : chaque élément de l'arborescence et chacun de
// ses onglets a son adresse. Recharger reste au même endroit, « Précédent »
// revient à l'élément ou à l'onglet d'avant, et un lien peut être envoyé à un
// membre. Les éléments pas encore repris dans l'écran de données s'ouvrent
// encore dans leur panneau, sans adresse.
// Un scénario n'a pas d'écran propre : son adresse ouvre l'onglet Scénarios de
// son exigence, le scénario mis en évidence (N16).
import type { TicketListFilter } from './tickets.js';
import { isThemeNumber, OUTSIDE_THEMES, type ThemeElementKind, type ThemePlace, ticketTypeOfThemeElementKind } from './themes.js';

/**
 * Onglets de l'initiative (N11) ; le premier est celui de l'adresse nue.
 * « Assistant » : les demandes de l'auteur sans élément choisi (AS22), absent sans assistant installé (AS25).
 */
export const INITIATIVE_TABS = ['overview', 'members', 'designations', 'settings', 'assistant'] as const;
export type InitiativeTab = (typeof INITIATIVE_TABS)[number];
/**
 * Onglets du Parcours (TH14, ADR-0033) : Thèmes, puis Tâches BABOK et Actions
 * suggérées, les deux onglets de l'ancien tableau de bord.
 */
export const JOURNEY_TABS = ['themes', 'tasks', 'suggested'] as const;
export type JourneyTab = (typeof JOURNEY_TABS)[number];
/** Onglets de l'équipe : Membres, Désignations. */
export const TEAM_TABS = ['members', 'designations'] as const;
export type TeamTab = (typeof TEAM_TABS)[number];
/** Onglets du nœud Parties prenantes : Liste, Matrice influence × intérêt. */
export const STAKEHOLDERS_TABS = ['list', 'matrix'] as const;
export type StakeholdersTab = (typeof STAKEHOLDERS_TABS)[number];
/** Onglets d'une partie prenante : Fiche, « À l'origine de ». */
export const STAKEHOLDER_TABS = ['sheet', 'origin'] as const;
export type StakeholderTab = (typeof STAKEHOLDER_TABS)[number];
/** Onglets d'un besoin : Fiche, Exigences, Liens. */
export const NEED_TABS = ['sheet', 'requirements', 'links'] as const;
export type NeedTab = (typeof NEED_TABS)[number];
/**
 * Onglets d'une exigence : Fiche, Scénarios (fonctionnelle seulement), Traçabilité,
 * Liens, Historique, Assistant (brouillons Gherkin de l'auteur partis d'elle, AS22 ;
 * absent sans assistant installé, AS25).
 */
export const REQUIREMENT_TABS = ['sheet', 'scenarios', 'trace', 'links', 'history', 'assistant'] as const;
export type RequirementTab = (typeof REQUIREMENT_TABS)[number];
/**
 * Onglets d'un ticket, de tout type : Fiche, Tickets de l'Epic (Epic seulement),
 * Liens, Commentaires, Pièces jointes, Historique, Assistant (Action seulement :
 * demandes de l'auteur qui préparent son atelier, AS22 ; absent sans assistant installé, AS25).
 */
export const TICKET_TABS = ['sheet', 'epic', 'links', 'comments', 'attachments', 'history', 'assistant'] as const;
export type TicketTab = (typeof TICKET_TABS)[number];
/**
 * Onglets d'une page : Contenu, Liens, Commentaires, Pièces jointes, Historique,
 * Assistant (demandes de l'auteur parties de la page, AS22 ; absent sans assistant installé, AS25).
 */
export const PAGE_TABS = ['content', 'links', 'comments', 'attachments', 'history', 'assistant'] as const;
export type PageTab = (typeof PAGE_TABS)[number];
/**
 * Onglets du référentiel : Domaines et tâches, Techniques, puis ceux de
 * l'Extension Agile, Principes agiles, Horizons, Techniques agiles (D7).
 */
export const AGILE_BABOK_TABS = ['principles', 'horizons', 'agile-techniques'] as const;
export const BABOK_TABS = ['areas', 'techniques', ...AGILE_BABOK_TABS] as const;
export type BabokTab = (typeof BABOK_TABS)[number];
/** Onglet de l'Extension Agile. */
export const isAgileBabokTab = (tab: BabokTab): boolean => (AGILE_BABOK_TABS as readonly string[]).includes(tab);
/**
 * Onglets de l'administration : Comptes, Demandes d'accès, Connexions, Initiatives sans propriétaire,
 * Acronymes, Statuts d'exigence, Types de ticket, Modèles de page, Pièces jointes,
 * Assistant (seulement si l'assistant est installé, AS25 et AS32).
 */
export const ADMIN_TABS = [
  'accounts',
  'access-requests',
  'connections',
  'orphans',
  'references',
  'statuses',
  'ticket-types',
  'page-templates',
  'attachments',
  'assistant',
] as const;
export type AdminTab = (typeof ADMIN_TABS)[number];

/** Panneau de la séance de questionnement : `true`, la séance ouverte (AO35) ; sinon l'identifiant d'une séance terminée (AO44). */
export type SessionPanel = true | string;

export type Screen =
  | { kind: 'myActions' }
  /** Hors de l'arborescence, dans la zone de droite (N3). */
  | { kind: 'alerts' }
  | { kind: 'babok'; tab: BabokTab }
  /**
   * Domaine, tâche ou technique, désigné par sa section (ex. « 3.1 ») ; principe,
   * horizon ou technique agile, par son identifiant stable (ex. « ae-7.17 »).
   */
  | { kind: 'babokElement'; elementId: string }
  | { kind: 'admin'; tab: AdminTab }
  /** Modèle de page de l'administration ; `null` : ajout d'un modèle. */
  | { kind: 'pageTemplate'; templateId: string | null }
  | { kind: 'initiative'; initiativeId: string; tab: InitiativeTab }
  /**
   * Fil de l'assistant (AS22) : toutes les demandes de l'auteur sur l'initiative ;
   * entrée « Assistant » en bas de la colonne de gauche, hors de l'arborescence.
   */
  | { kind: 'assistantThread'; initiativeId: string }
  /** Parcours, écran d'accueil de l'initiative (TH13) ; hors de l'arborescence, au-dessus d'elle. */
  | { kind: 'journey'; initiativeId: string; tab: JourneyTab }
  /**
   * Un des huit thèmes, ou « Hors des thèmes » (TH14) ; `session` : le panneau ouvert
   * par-dessus un des huit, sur la séance ouverte (AO35) ou, par son identifiant, sur
   * une séance terminée (AO44).
   */
  | { kind: 'theme'; initiativeId: string; theme: ThemePlace; session?: SessionPanel }
  | { kind: 'team'; initiativeId: string; tab: TeamTab }
  /** Membre de l'équipe, par l'identifiant de son compte. */
  | { kind: 'member'; initiativeId: string; userId: string }
  | { kind: 'stakeholders'; initiativeId: string; tab: StakeholdersTab }
  | { kind: 'stakeholder'; initiativeId: string; stakeholderId: string; tab: StakeholderTab }
  | { kind: 'need'; initiativeId: string; needId: string; tab: NeedTab }
  | { kind: 'needs'; initiativeId: string }
  | { kind: 'requirements'; initiativeId: string }
  | { kind: 'requirement'; initiativeId: string; requirementId: string; tab: RequirementTab }
  /** Onglet Scénarios de son exigence, le scénario mis en évidence (N16). */
  | { kind: 'scenario'; initiativeId: string; requirementId: string; scenarioId: string }
  /** Liste des tickets ; filtrée si elle est ouverte depuis un thème (TH22) ou la carte du résumé. */
  | { kind: 'tickets'; initiativeId: string; filter?: TicketListFilter }
  /** Ticket de tout type, ouvert ou fermé (N8). */
  | { kind: 'ticket'; initiativeId: string; ticketId: string; tab: TicketTab }
  /** Nœud Pages : la liste des pages. */
  | { kind: 'pages'; initiativeId: string }
  | { kind: 'page'; initiativeId: string; pageId: string; tab: PageTab };

/** Écrans hors de toute initiative. */
export type GlobalScreen = Extract<Screen, { kind: 'myActions' | 'alerts' | 'babok' | 'babokElement' | 'admin' | 'pageTemplate' }>;
/** Écran d'une initiative, quel qu'il soit. */
export type InitiativeScreen = Exclude<Screen, GlobalScreen>;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const ID = new RegExp(`^${UUID}$`, 'i');
const INITIATIVE_PATH = new RegExp(`^/initiatives/(${UUID})((?:/[^/]+)*)/?$`, 'i');
/** Segment du fil de l'assistant, distinct de l'onglet « Assistant » de l'initiative. */
const ASSISTANT_THREAD = 'assistant-thread';
/** Segments du Parcours et de ses thèmes. */
const JOURNEY = 'journey';
const THEMES = 'themes';
/** Segment du panneau de la séance de questionnement (AO35). */
const SESSION = 'session';
/**
 * Ancien nœud Tableau de bord (ADR-0033) : son adresse nue était l'onglet Tâches BABOK.
 * Liste figée à dessein, indépendante de JOURNEY_TABS : elle décrit des adresses déjà envoyées.
 */
const OLD_DASHBOARD = 'dashboard';
const OLD_DASHBOARD_TABS = ['tasks', 'suggested'] as const;

/** Thème d'un segment d'adresse : son numéro, ou « Hors des thèmes » ; null s'il n'existe pas. */
function readThemePlace(segment: string): ThemePlace | null {
  if (segment === OUTSIDE_THEMES) return OUTSIDE_THEMES;
  const number = Number(segment);
  return String(number) === segment && isThemeNumber(number) ? number : null;
}
/** Segment de la liste des tickets ouverts et fermés, ouverte depuis un thème (TH22). */
const ALL_TICKETS = 'all';
/** Segment de l'ajout d'un modèle de page. */
const NEW_TEMPLATE = 'new';
/** Identifiant d'un élément du référentiel : sa section, précédée de « ae- » pour l'Extension Agile. */
const BABOK_ELEMENT = /^(?:ae-)?\d+(?:\.\d+)*$/;

/** Segment d'onglet : absent pour le premier onglet. */
const tabSegment = (tabs: readonly string[], tab: string) => (tab === tabs[0] ? '' : `/${tab}`);

export function screenPath(screen: Screen): string {
  switch (screen.kind) {
    case 'myActions':
      return '/';
    case 'alerts':
      return '/alerts';
    case 'babok':
      return `/babok${tabSegment(BABOK_TABS, screen.tab)}`;
    case 'babokElement':
      return `/babok/${screen.elementId}`;
    case 'admin':
      return `/admin${tabSegment(ADMIN_TABS, screen.tab)}`;
    case 'pageTemplate':
      return `/admin/page-templates/${screen.templateId ?? NEW_TEMPLATE}`;
  }
  const base = `/initiatives/${screen.initiativeId}`;
  switch (screen.kind) {
    case 'initiative':
      return base + tabSegment(INITIATIVE_TABS, screen.tab);
    case 'assistantThread':
      return `${base}/${ASSISTANT_THREAD}`;
    case 'journey':
      return `${base}/${JOURNEY}${tabSegment(JOURNEY_TABS, screen.tab)}`;
    case 'theme':
      return [base, JOURNEY, THEMES, screen.theme, ...(screen.session ? [SESSION] : []), ...(typeof screen.session === 'string' ? [screen.session] : [])].join('/');
    case 'team':
      return `${base}/team${tabSegment(TEAM_TABS, screen.tab)}`;
    case 'member':
      return `${base}/team/members/${encodeURIComponent(screen.userId)}`;
    case 'stakeholders':
      return `${base}/stakeholders${tabSegment(STAKEHOLDERS_TABS, screen.tab)}`;
    case 'stakeholder':
      return `${base}/stakeholders/${screen.stakeholderId}${tabSegment(STAKEHOLDER_TABS, screen.tab)}`;
    case 'need':
      return `${base}/needs/${screen.needId}${tabSegment(NEED_TABS, screen.tab)}`;
    case 'requirement':
      return `${base}/requirements/${screen.requirementId}${tabSegment(REQUIREMENT_TABS, screen.tab)}`;
    case 'scenario':
      return `${base}/requirements/${screen.requirementId}/scenarios/${screen.scenarioId}`;
    case 'ticket':
      return `${base}/tickets/${screen.ticketId}${tabSegment(TICKET_TABS, screen.tab)}`;
    case 'page':
      return `${base}/pages/${screen.pageId}${tabSegment(PAGE_TABS, screen.tab)}`;
    case 'tickets': {
      if (!screen.filter) return `${base}/tickets`;
      const { type } = screen.filter;
      return `${base}/tickets/${ALL_TICKETS}${type === null ? '' : `/${encodeURIComponent(type)}`}`;
    }
    case 'needs':
    case 'requirements':
    case 'pages':
      return `${base}/${screen.kind}`;
  }
}

/** Onglet d'un segment : le premier sans segment, null si l'onglet est inconnu. */
function readTab<T extends string>(tabs: readonly T[], segments: readonly string[]): T | null {
  if (segments.length === 0) return tabs[0]!;
  if (segments.length > 1) return null;
  return tabs.find((tab) => tab === segments[0]) ?? null;
}

/** Écran d'une adresse ; une adresse inconnue mène à l'accueil. */
export function parseScreenPath(path: string): Screen {
  return parseGlobalPath(path) ?? parseInitiativePath(path) ?? { kind: 'myActions' };
}

function parseGlobalPath(path: string): Screen | null {
  const [first, ...rest] = path.split('/').filter(Boolean);
  switch (first) {
    case 'alerts':
      return rest.length === 0 ? { kind: 'alerts' } : null;
    case 'babok': {
      const [elementId, ...extra] = rest;
      if (elementId && BABOK_ELEMENT.test(elementId)) return extra.length === 0 ? { kind: 'babokElement', elementId } : null;
      const tab = readTab(BABOK_TABS, rest);
      return tab && { kind: 'babok', tab };
    }
    case 'admin': {
      const [tabName, templateId, ...extra] = rest;
      if (tabName === 'page-templates' && templateId !== undefined) {
        if (extra.length > 0) return null;
        if (templateId === NEW_TEMPLATE) return { kind: 'pageTemplate', templateId: null };
        return ID.test(templateId) ? { kind: 'pageTemplate', templateId } : null;
      }
      const tab = readTab(ADMIN_TABS, rest);
      return tab && { kind: 'admin', tab };
    }
    default:
      return null;
  }
}

function parseInitiativePath(path: string): Screen | null {
  const match = INITIATIVE_PATH.exec(path);
  if (!match) return null;
  const initiativeId = match[1]!;
  const segments = match[2]!.split('/').filter(Boolean);
  const [first, ...rest] = segments;
  switch (first) {
    case ASSISTANT_THREAD:
      return rest.length === 0 ? { kind: 'assistantThread', initiativeId } : null;
    case JOURNEY: {
      const [tabName, place, ...extra] = rest;
      if (tabName === THEMES && place !== undefined) {
        const theme = readThemePlace(place);
        if (theme === null) return null;
        if (extra.length === 0) return { kind: 'theme', initiativeId, theme };
        const [segment, sessionId, ...more] = extra;
        if (segment !== SESSION || theme === OUTSIDE_THEMES || more.length > 0) return null;
        if (sessionId === undefined) return { kind: 'theme', initiativeId, theme, session: true };
        return ID.test(sessionId) ? { kind: 'theme', initiativeId, theme, session: sessionId } : null;
      }
      const tab = readTab(JOURNEY_TABS, rest);
      return tab && { kind: 'journey', initiativeId, tab };
    }
    case OLD_DASHBOARD: {
      // Ancienne adresse du tableau de bord : l'onglet correspondant du Parcours (TH18).
      const tab = readTab(OLD_DASHBOARD_TABS, rest);
      return tab && { kind: 'journey', initiativeId, tab };
    }
    case 'team': {
      const [tabName, userId, ...extra] = rest;
      if (tabName === 'members' && userId !== undefined) {
        return extra.length === 0 ? { kind: 'member', initiativeId, userId: decodeURIComponent(userId) } : null;
      }
      const tab = readTab(TEAM_TABS, rest);
      return tab && { kind: 'team', initiativeId, tab };
    }
    case 'stakeholders': {
      // Une partie prenante (son identifiant), sinon un onglet du nœud.
      const [stakeholderId, ...tabs] = rest;
      if (stakeholderId && ID.test(stakeholderId)) {
        const tab = readTab(STAKEHOLDER_TABS, tabs);
        return tab && { kind: 'stakeholder', initiativeId, stakeholderId, tab };
      }
      const tab = readTab(STAKEHOLDERS_TABS, rest);
      return tab && { kind: 'stakeholders', initiativeId, tab };
    }
    case 'needs': {
      const [needId, ...tabs] = rest;
      if (!needId) return { kind: 'needs', initiativeId };
      if (!ID.test(needId)) return null;
      const tab = readTab(NEED_TABS, tabs);
      return tab && { kind: 'need', initiativeId, needId, tab };
    }
    case 'requirements': {
      const [requirementId, ...tabs] = rest;
      if (!requirementId) return { kind: 'requirements', initiativeId };
      if (!ID.test(requirementId)) return null;
      const [tabName, scenarioId, ...extra] = tabs;
      if (tabName === 'scenarios' && scenarioId !== undefined) {
        return ID.test(scenarioId) && extra.length === 0 ? { kind: 'scenario', initiativeId, requirementId, scenarioId } : null;
      }
      const tab = readTab(REQUIREMENT_TABS, tabs);
      return tab && { kind: 'requirement', initiativeId, requirementId, tab };
    }
    case 'tickets': {
      const [ticketId, ...tabs] = rest;
      if (!ticketId) return { kind: 'tickets', initiativeId };
      if (ticketId === ALL_TICKETS) {
        const [type, ...extra] = tabs;
        if (extra.length > 0) return null;
        return { kind: 'tickets', initiativeId, filter: { type: type === undefined ? null : decodeURIComponent(type) } };
      }
      if (!ID.test(ticketId)) return null;
      const tab = readTab(TICKET_TABS, tabs);
      return tab && { kind: 'ticket', initiativeId, ticketId, tab };
    }
    case 'pages': {
      const [pageId, ...tabs] = rest;
      if (!pageId) return { kind: 'pages', initiativeId };
      if (!ID.test(pageId)) return null;
      const tab = readTab(PAGE_TABS, tabs);
      return tab && { kind: 'page', initiativeId, pageId, tab };
    }
    default: {
      const tab = readTab(INITIATIVE_TABS, segments);
      return tab && { kind: 'initiative', initiativeId, tab };
    }
  }
}

/**
 * « Ouvrir la liste complète » d'une section d'un thème (TH22) : la liste de
 * l'arborescence pour cette sorte, qui montre toute l'initiative ; pour un ticket,
 * la liste des tickets filtrée sur son type, ouverts et fermés ; pour les « Autres
 * tickets », sur aucun type (tranché le 11.12.2026).
 */
export function themeFullList(initiativeId: string, kind: ThemeElementKind): InitiativeScreen {
  switch (kind) {
    case 'stakeholder':
      return { kind: 'stakeholders', initiativeId, tab: 'list' };
    case 'need':
      return { kind: 'needs', initiativeId };
    case 'requirement':
    case 'scenario':
      return { kind: 'requirements', initiativeId };
    case 'page':
      return { kind: 'pages', initiativeId };
    default:
      return { kind: 'tickets', initiativeId, filter: { type: ticketTypeOfThemeElementKind(kind) } };
  }
}

/** Le Parcours de l'initiative, onglet « Thèmes » : son écran d'accueil (TH13). */
export const journeyHome = (initiativeId: string): Extract<Screen, { kind: 'journey' }> => ({ kind: 'journey', initiativeId, tab: 'themes' });

export const sameScreen = (a: Screen, b: Screen) => screenPath(a) === screenPath(b);

/** Initiative que montre l'écran, null hors de toute initiative (« Mes actions », alertes…). */
export const screenInitiativeId = (screen: Screen): string | null =>
  'initiativeId' in screen ? screen.initiativeId : null;
