// Bulles d'aide de la colonne de gauche (spécification « thèmes », TH30, TH31) :
// ce que dit la bulle d'une entrée fixe ou d'un élément de l'arborescence. Les
// thèmes d'un élément viennent du module commun des thèmes. Utilisé par le web.
import type { TreeBranch, TreeNodeRef } from './initiative-tree.js';
import { type Locale, type MessageKey, translate } from './i18n.js';
import type { PageRow } from './pages.js';
import type { AnalysisApproach, InitiativeDto } from './schemas.js';
import { OUTSIDE_THEMES, themeElementKindOfTicketType, themeName, type ThemePlace, themePlacesOf } from './themes.js';
import type { TicketType } from './ticket-type-catalog.js';

/** Contenu d'une bulle : titre, texte, puis une ligne par thème (vide pour une entrée fixe), et une dernière phrase (icônes, TH36). */
export interface HelpTip {
  title: string;
  text: string;
  places: string[];
  hint?: string;
}

/** Ce que la bulle d'un élément lit de l'initiative : le type d'un ticket, la tâche d'une action, la tâche et le modèle d'une page. */
export interface HelpTipSource {
  tickets: readonly { id: string; type: TicketType }[];
  actions: readonly { id: string; taskId: string }[];
  pages: readonly Pick<PageRow, 'id' | 'taskId' | 'templateId'>[];
}

/** Entrées de la colonne hors de l'arborescence, et « Rechercher » (TH30). */
export type HelpTipEntry = 'journey' | 'assistant' | 'myActions' | 'babok' | 'admin' | 'search';

/** Libellé (déjà affiché ailleurs) et texte de chaque entrée fixe. */
const FIXED_ENTRIES = {
  journey: ['journey.title', 'helpTip.journey'],
  assistant: ['assistant.thread', 'helpTip.assistant'],
  myActions: ['actions.title', 'helpTip.myActions'],
  babok: ['babok.open', 'helpTip.babok'],
  admin: ['admin.open', 'helpTip.admin'],
  search: ['palette.open', 'helpTip.search'],
  initiative: ['theme.initiativeRecord', 'helpTip.initiative'],
  team: ['tree.team', 'helpTip.team'],
  noEpic: ['tree.noEpic', 'helpTip.noEpic'],
  stakeholders: ['tree.stakeholders', 'helpTip.stakeholders'],
  needs: ['tree.needs', 'helpTip.needs'],
  requirements: ['tree.requirements', 'helpTip.requirements'],
  tickets: ['tree.tickets', 'helpTip.tickets'],
  pages: ['tree.pages', 'helpTip.pages'],
} as const satisfies Record<HelpTipEntry | TreeBranch | 'initiative' | 'team' | 'noEpic', readonly [MessageKey, MessageKey]>;

function fixedTip(locale: Locale, entry: keyof typeof FIXED_ENTRIES): HelpTip {
  const [title, text] = FIXED_ENTRIES[entry];
  return { title: translate(locale, title), text: translate(locale, text), places: [] };
}

/** Bulle d'une entrée hors de l'arborescence (TH30). */
export const fixedEntryHelpTip = (locale: Locale, entry: HelpTipEntry): HelpTip => fixedTip(locale, entry);

/** État montré par l'une des deux icônes de l'initiative (TH34) : l'approche d'analyse, puis l'Extension Agile. */
export type InitiativeIndicatorState = AnalysisApproach | 'none' | 'agileOn' | 'agileOff';

/** Une icône de l'initiative et sa bulle ; `unset` : approche pas encore choisie ou Extension désactivée, icône en pointillés (TH34). */
export interface InitiativeIndicator {
  state: InitiativeIndicatorState;
  unset: boolean;
  tip: HelpTip;
}

/**
 * Les deux icônes de l'initiative (TH33, TH34), toujours affichées : l'approche
 * d'analyse, puis l'Extension Agile ; leur bulle donne l'état, ce qu'il implique,
 * puis invite à ouvrir la fiche de l'initiative (TH36, TH41).
 */
export function initiativeIndicators(
  locale: Locale,
  initiative: Pick<InitiativeDto, 'analysisApproach' | 'agileExtensionEnabled'>,
): [InitiativeIndicator, InitiativeIndicator] {
  const indicator = (state: InitiativeIndicatorState): InitiativeIndicator => ({
    state,
    unset: state === 'none' || state === 'agileOff',
    tip: {
      title: translate(locale, `initiativeIndicator.title.${state}`),
      text: translate(locale, `initiativeIndicator.${state}`),
      places: [],
      hint: translate(locale, 'initiativeIndicator.openSheet'),
    },
  });
  return [
    indicator(initiative.analysisApproach ?? 'none'),
    indicator(initiative.agileExtensionEnabled ? 'agileOn' : 'agileOff'),
  ];
}

/** Ligne d'un thème : « Thème 5 · Décrire les exigences », ou « Hors des thèmes » (TH31). */
function placeLine(locale: Locale, place: ThemePlace): string {
  return place === OUTSIDE_THEMES
    ? themeName(locale, place)
    : translate(locale, 'helpTip.themeLine', { n: place, name: themeName(locale, place) });
}

/**
 * Bulle d'un nœud de l'arborescence : nœud fixe (TH30) ou élément (TH31) ;
 * null pour un élément absent des listes fournies (rechargement en cours).
 */
export function treeNodeHelpTip(
  locale: Locale,
  ref: TreeNodeRef,
  source: HelpTipSource,
  typeLabel: (type: TicketType) => string,
): HelpTip | null {
  const elementTip = (title: string, text: MessageKey, places: ThemePlace[]): HelpTip => ({
    title,
    text: translate(locale, text),
    places: places.map((place) => placeLine(locale, place)),
  });
  const tip = (kind: 'stakeholder' | 'need' | 'requirement' | 'scenario' | 'page', places: ThemePlace[]) =>
    elementTip(translate(locale, `helpTip.title.${kind}`), `helpTip.${kind}`, places);
  switch (ref.kind) {
    case 'initiative':
    case 'team':
    case 'noEpic':
      return fixedTip(locale, ref.kind);
    case 'branch':
      return fixedTip(locale, ref.branch);
    case 'stakeholder':
    case 'need':
    case 'requirement':
    case 'scenario':
      return tip(ref.kind, themePlacesOf({ kind: ref.kind }));
    case 'page': {
      const page = source.pages.find((p) => p.id === ref.id);
      return page ? tip('page', themePlacesOf({ kind: 'page', taskId: page.taskId, templateId: page.templateId })) : null;
    }
    case 'ticket': {
      const ticket = source.tickets.find((t) => t.id === ref.id);
      if (!ticket) return null;
      const kind = themeElementKindOfTicketType(ticket.type);
      const text = kind === 'epic' ? 'helpTip.epic' : 'helpTip.ticket';
      if (kind !== 'action') return elementTip(typeLabel(ticket.type), text, themePlacesOf({ kind }));
      // Une action se range par sa tâche (TH4) ; sans elle, pas de bulle plutôt qu'une bulle sans thème.
      const action = source.actions.find((a) => a.id === ticket.id);
      return action ? elementTip(typeLabel(ticket.type), text, themePlacesOf({ kind, taskId: action.taskId })) : null;
    }
    default:
      return null;
  }
}
