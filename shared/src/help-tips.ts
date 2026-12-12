// Bulles d'aide de la colonne de gauche (spécification « thèmes », TH30, TH31) :
// ce que dit la bulle d'une entrée fixe ou d'un élément de l'arborescence. Les
// thèmes d'un élément viennent du module commun des thèmes. Utilisé par le web.
import type { TreeBranch, TreeNodeRef } from './initiative-tree.js';
import { type Locale, type MessageKey, translate } from './i18n.js';
import type { PageRow } from './pages.js';
import { OUTSIDE_THEMES, themeElementKindOfTicketType, themeName, type ThemePlace, themePlacesOf } from './themes.js';
import type { TicketType } from './ticket-type-catalog.js';

/** Contenu d'une bulle : titre, texte, puis une ligne par thème (vide pour une entrée fixe). */
export interface HelpTip {
  title: string;
  text: string;
  places: string[];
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
  const tip = (kind: 'stakeholder' | 'need' | 'requirement' | 'scenario' | 'page', places: ThemePlace[]): HelpTip => ({
    title: translate(locale, `helpTip.title.${kind}`),
    text: translate(locale, `helpTip.${kind}`),
    places: places.map((place) => placeLine(locale, place)),
  });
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
      // Une action se range par sa tâche (TH4) ; les autres tickets par leur seule sorte.
      let places: ThemePlace[];
      if (kind === 'action') {
        const action = source.actions.find((a) => a.id === ticket.id);
        places = action ? themePlacesOf({ kind, taskId: action.taskId }) : [];
      } else {
        places = themePlacesOf({ kind });
      }
      return {
        title: typeLabel(ticket.type),
        text: translate(locale, kind === 'epic' ? 'helpTip.epic' : 'helpTip.ticket'),
        places: places.map((place) => placeLine(locale, place)),
      };
    }
    default:
      return null;
  }
}
