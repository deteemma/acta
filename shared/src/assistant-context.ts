// Données lues par l'assistant (AS14 à AS18, ticket 07) et message envoyé à
// Hermes (AS26 à AS29, AS36 bis). L'API lit l'initiative avec les droits de
// l'auteur (ADR-0006, ADR-0022) et remplit AssistantContext ; le texte est
// assemblé ici, une seule fois, pour l'estimation de la taille (AS21) comme pour l'envoi.
import type {
  ActionAssistantUsage,
  AssistantMode,
  OfferedAssistantUsage,
  PageAssistantUsage,
  ReadingAssistantUsage,
  RequirementAssistantUsage,
} from './assistant-requests.js';
import { type Locale, type MessageKey, translate } from './i18n.js';
import type { LinkSide } from './links.js';
import type { NeedNature } from './needs.js';
import type { PageNode } from './pages.js';
import type { RequirementSubtype, RequirementType } from './requirements.js';
import type { InitiativeRole } from './roles.js';
import type { AnalysisApproach } from './schemas.js';
import type { StakeholderLevel, StakeholderRole } from './stakeholders.js';

/**
 * Ce que l'API a lu de l'initiative, sous la RLS de l'auteur. Les libellés des
 * catalogues paramétrables (types et statuts de ticket, statuts d'exigence,
 * BABOK) arrivent déjà dans la langue de l'auteur ; les textes saisis, tels quels.
 * Rien de ce qu'exclut AS15 n'y figure, sauf la description des tickets fermés,
 * écartée ici.
 */
export interface AssistantContext {
  /** Instant de la lecture (ISO). */
  now: string;
  /** Date du jour, AAAA-MM-JJ. */
  today: string;
  initiative: {
    code: string;
    name: string;
    archived: boolean;
    analysisApproach: AnalysisApproach | null;
    /** AAAA-MM-JJ */
    startDate: string | null;
    /** AAAA-MM-JJ */
    plannedEndDate: string | null;
    agileExtensionEnabled: boolean;
    members: { name: string; role: InitiativeRole }[];
  };
  stakeholders: {
    /** Identifiant, jamais transmis : il nomme la partie prenante dans le signal de changement (AS19). */
    id: string;
    name: string;
    roles: StakeholderRole[];
    influence: StakeholderLevel | null;
    interest: StakeholderLevel | null;
  }[];
  needs: { reference: string; title: string; nature: NeedNature; description: string | null; sources: string[] }[];
  requirements: {
    reference: string;
    title: string;
    type: RequirementType;
    subtype: RequirementSubtype | null;
    /** Libellé du statut. */
    status: string;
    /** Dernier passage au statut actuel (ISO). */
    statusSince: string;
    statement: string;
    /** Référence de l'exigence parente. */
    parent: string | null;
    /** Références des besoins liés. */
    needs: string[];
    /** Noms des sources. */
    sources: string[];
  }[];
  tickets: {
    reference: string;
    /** Code du type, jamais transmis : il accorde le signal de changement (AS19). */
    typeCode: string;
    /** Libellés du type et du statut. */
    type: string;
    title: string;
    status: string;
    /** Statut fermé : la description n'est pas transmise (AS15). */
    closed: boolean;
    /** AAAA-MM-JJ */
    dueDate: string | null;
    assignee: string | null;
    /** Référence de l'Epic. */
    epic: string | null;
    /** Tâche et technique BABOK, avec leur numéro. */
    task: string | null;
    technique: string | null;
    description: string | null;
  }[];
  /** Actions suggérées affichées aujourd'hui, sans celles qui ont été écartées. */
  suggestedActions: { title: string; justification: string }[];
  /** Liste des pages, sans leur contenu (AS14). */
  pages: { reference: string; title: string; parent: string | null }[];
  /** Référentiel BABOK, pour Prochaines étapes, Faire le point et Préparer un atelier ; null sinon. */
  babok: {
    tasks: { label: string; covered: boolean }[];
    /** Horizons de l'Extension Agile, si le module est activé ; null sinon. */
    agileHorizons: string[] | null;
  } | null;
  /**
   * Pages choisies (AS14, ticket 07, point 3), dans l'ordre de la demande : leur
   * dernier enregistrement (titre et contenu) ; leurs liens pour la traçabilité
   * seulement (null sinon). Vide pour les usages sans page.
   */
  chosenPages: {
    reference: string;
    title: string;
    content: PageNode | null;
    /** Références des besoins, exigences et tickets liés. */
    links: { needs: string[]; requirements: string[]; tickets: string[] } | null;
  }[];
  /**
   * Action choisie pour Préparer un atelier (AS14, ticket 07, point 3) : sa
   * description, même fermée depuis la demande (exception à AS15, décision du
   * 29.11.2026 ; null si elle n'en a pas), ses parties prenantes concernées
   * et ses liens, ceux de son onglet Liens. Null pour les autres usages.
   */
  chosenAction: {
    reference: string;
    title: string;
    description: string | null;
    /** Noms des parties prenantes concernées. */
    stakeholders: string[];
    links: {
      /** Nature vue depuis l'action (« est bloqué par DNF-QU-001 »). */
      tickets: { side: LinkSide; reference: string }[];
      needs: string[];
      requirements: string[];
      pages: string[];
    };
  } | null;
  /**
   * Exigences choisies pour le brouillon Gherkin (AS14, ticket 07, point 3), dans
   * l'ordre de la demande : la langue de leur fonctionnalité (gherkinDraftLanguage),
   * leur Contexte et leurs scénarios existants, dans leur ordre. Leur énoncé est
   * dans la partie commune. Vide pour les autres usages.
   */
  chosenRequirements: {
    reference: string;
    title: string;
    language: Locale;
    background: string | null;
    scenarios: { reference: string; title: string; text: string }[];
  }[];
}

const DAY_MS = 24 * 60 * 60 * 1000;
const EMPTY = '—';

/** Date AAAA-MM-JJ des données : 26.11.2026 en français, 2026-11-26 en anglais. */
export function assistantDate(locale: Locale, isoDate: string): string {
  const [year, month, day] = isoDate.slice(0, 10).split('-');
  return locale === 'fr' ? `${day}.${month}.${year}` : `${year}-${month}-${day}`;
}

/** Jours entre deux dates AAAA-MM-JJ. */
const daysBetween = (from: string, to: string) => Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

/** Le texte des données lues, en Markdown, faits calculés en tête (AS16). */
export function assistantContextText(locale: Locale, data: AssistantContext): string {
  const t = (key: MessageKey, params?: Record<string, string | number>) => translate(locale, key, params);
  const date = (iso: string | null) => (iso ? assistantDate(locale, iso) : EMPTY);
  const days = (n: number) => t(n === 1 ? 'assistantContext.day' : 'assistantContext.days', { n });
  const list = (items: readonly string[]) => (items.length ? items.join(', ') : EMPTY);
  const fields = (pairs: [MessageKey, string][]) => pairs.map(([key, value]) => `${t(key)}${colon(locale)}${value}`).join(' ; ');
  /** Texte saisi sur plusieurs lignes, sous l'élément de liste. */
  const block = (key: MessageKey, text: string | null) =>
    text?.trim() ? [`  ${t(key)}${colon(locale).trimEnd()}`, ...text.split(/\r?\n/).map((line) => `  ${line}`)] : [];
  const section = (title: string, lines: string[]) => [`## ${title}`, '', ...(lines.length ? lines : [`- ${EMPTY}`]), ''];

  const { initiative, today } = data;
  const lines: string[] = [];

  // Faits calculés par ACTA (AS16).
  const facts: string[] = [`- ${t('assistantContext.today', { date: date(today) })}`];
  const end = initiative.plannedEndDate;
  if (!end) facts.push(`- ${t('assistantContext.endNotSet')}`);
  else {
    const left = daysBetween(today, end);
    facts.push(
      `- ${
        left > 0 ? t('assistantContext.endIn', { date: date(end), days: days(left) })
        : left === 0 ? t('assistantContext.endToday', { date: date(end) })
        : t('assistantContext.endPassed', { date: date(end), days: days(-left) })
      }`,
    );
  }
  const overdue = data.tickets.filter((ticket) => !ticket.closed && ticket.dueDate != null && ticket.dueDate < today);
  if (overdue.length === 0) facts.push(`- ${t('assistantContext.noOverdue')}`);
  else {
    facts.push(`- ${t('assistantContext.overdue')}${colon(locale).trimEnd()}`);
    for (const ticket of overdue) {
      const late = days(daysBetween(ticket.dueDate!, today));
      facts.push(`  - ${t('assistantContext.overdueItem', { reference: ticket.reference, days: late, date: date(ticket.dueDate) })}`);
    }
  }
  if (data.requirements.length > 0) {
    facts.push(`- ${t('assistantContext.statusAge')}${colon(locale).trimEnd()}`);
    for (const r of data.requirements) {
      const age = Math.floor((Date.parse(data.now) - Date.parse(r.statusSince)) / DAY_MS);
      facts.push(`  - ${t('assistantContext.statusAgeItem', { reference: r.reference, status: r.status, days: days(age) })}`);
    }
  }
  if (data.tickets.length > 0) {
    facts.push(`- ${t('assistantContext.ticketCounts')}${colon(locale).trimEnd()}`);
    const byType = new Map<string, Map<string, number>>();
    for (const ticket of data.tickets) {
      const statuses = byType.get(ticket.type) ?? new Map<string, number>();
      byType.set(ticket.type, statuses);
      statuses.set(ticket.status, (statuses.get(ticket.status) ?? 0) + 1);
    }
    for (const [type, statuses] of byType) {
      facts.push(`  - ${type}${colon(locale)}${[...statuses].map(([status, n]) => `${status} ${n}`).join(', ')}`);
    }
  }
  if (data.babok) {
    const covered = data.babok.tasks.filter((task) => task.covered).length;
    facts.push(`- ${t('assistantContext.coveredTasks', { covered, total: data.babok.tasks.length })}`);
  }
  lines.push(...section(t('assistantContext.facts'), facts));

  // Fiche de l'initiative.
  const owners = initiative.members.filter((m) => m.role === 'owner').map((m) => m.name);
  lines.push(
    `# ${t('assistantContext.initiative', { name: initiative.name, code: initiative.code })}`,
    '',
    ...(
      [
        ['assistantContext.code', initiative.code],
        ['assistantContext.status', initiative.archived ? t('initiative.archived') : t('assistantContext.active')],
        ['initiative.analysisApproach', initiative.analysisApproach ? t(`approach.${initiative.analysisApproach}`) : EMPTY],
        ['initiative.startDate', date(initiative.startDate)],
        ['initiative.plannedEndDate', date(initiative.plannedEndDate)],
        ['assistantContext.owner', list(owners)],
        ['assistantContext.members', list(initiative.members.map((m) => `${m.name} (${t(`role.${m.role}`)})`))],
        [
          'initiative.agileExtension',
          t(initiative.agileExtensionEnabled ? 'initiative.agileExtensionEnabled' : 'initiative.agileExtensionDisabled'),
        ],
      ] as [MessageKey, string][]
    ).map(([key, value]) => `- ${t(key)}${colon(locale)}${value}`),
    '',
  );

  const level = (value: StakeholderLevel | null) => (value ? t(`stakeholderLevel.${value}`) : EMPTY);
  lines.push(
    ...section(
      t('tree.stakeholders'),
      data.stakeholders.map(
        (s) =>
          `- ${s.name} — ${fields([
            ['assistantContext.roles', list(s.roles.map((role) => t(`stakeholderRole.${role}`)))],
            ['assistantContext.influence', level(s.influence)],
            ['assistantContext.interest', level(s.interest)],
          ])}`,
      ),
    ),
  );

  lines.push(
    ...section(
      t('tree.needs'),
      data.needs.flatMap((n) => [
        `- ${n.reference} — ${n.title} — ${fields([
          ['assistantContext.nature', t(`needNature.${n.nature}`)],
          ['assistantContext.sources', list(n.sources)],
        ])}`,
        ...block('assistantContext.description', n.description),
      ]),
    ),
  );

  lines.push(
    ...section(
      t('tree.requirements'),
      data.requirements.flatMap((r) => {
        const type = t(`requirementType.${r.type}`) + (r.subtype ? ` (${t(`requirementSubtype.${r.subtype}`)})` : '');
        return [
          `- ${r.reference} — ${r.title} — ${fields([
            ['assistantContext.type', type],
            ['assistantContext.status', t('assistantContext.statusSince', { status: r.status, date: date(r.statusSince) })],
            ['assistantContext.parent', r.parent ?? EMPTY],
            ['assistantContext.needs', list(r.needs)],
            ['assistantContext.sources', list(r.sources)],
          ])}`,
          ...block('assistantContext.statement', r.statement),
        ];
      }),
    ),
  );

  lines.push(
    ...section(
      t('tree.tickets'),
      data.tickets.flatMap((ticket) => {
        const optional: [MessageKey, string | null][] = [
          ['assistantContext.epic', ticket.epic],
          ['assistantContext.task', ticket.task],
          ['assistantContext.technique', ticket.technique],
        ];
        return [
          `- ${ticket.reference} — ${ticket.type} — ${ticket.title} — ${fields([
            ['assistantContext.status', ticket.status],
            ['assistantContext.dueDate', date(ticket.dueDate)],
            ['assistantContext.assignee', ticket.assignee ?? EMPTY],
            ...optional.filter((pair): pair is [MessageKey, string] => pair[1] != null),
          ])}`,
          // Description des seuls tickets non fermés (AS15).
          ...(ticket.closed ? [] : block('assistantContext.description', ticket.description)),
        ];
      }),
    ),
  );

  lines.push(
    ...section(
      t('assistantContext.suggestedActions'),
      data.suggestedActions.map((s) => `- ${s.title} — ${s.justification}`),
    ),
  );

  lines.push(
    ...section(
      t('assistantContext.pagesList'),
      data.pages.map((p) => `- ${p.reference} — ${p.title}${p.parent ? ` (${t('assistantContext.parentPage')}${colon(locale)}${p.parent})` : ''}`),
    ),
  );

  if (data.babok) {
    lines.push(
      ...section(
        t('assistantContext.babokTasks'),
        data.babok.tasks.map(
          (task) => `- ${task.label}${colon(locale)}${t(task.covered ? 'assistantContext.covered' : 'assistantContext.notCovered')}`,
        ),
      ),
    );
    if (data.babok.agileHorizons) {
      lines.push(...section(t('assistantContext.agileHorizons'), data.babok.agileHorizons.map((h) => `- ${h}`)));
    }
  }

  // Pages choisies : contenu en texte lisible, jamais le JSON (ADR-0019, AS21).
  for (const chosen of data.chosenPages) {
    const links = chosen.links
      ? [
          `- ${t('assistantContext.linkedNeeds')}${colon(locale)}${list(chosen.links.needs)}`,
          `- ${t('assistantContext.linkedRequirements')}${colon(locale)}${list(chosen.links.requirements)}`,
          `- ${t('assistantContext.linkedTickets')}${colon(locale)}${list(chosen.links.tickets)}`,
          '',
        ]
      : [];
    const content = pageReadableText(chosen.content);
    lines.push(
      `## ${t('assistantContext.chosenPage', { reference: chosen.reference, title: chosen.title })}`,
      '',
      ...links,
      content || t('assistantContext.emptyPage'),
      '',
    );
  }

  // Action à préparer : description, parties prenantes concernées, liens (ticket 07, point 3).
  const action = data.chosenAction;
  if (action) {
    const descriptionLabel = t('assistantContext.description');
    const description = action.description?.trim()
      ? [`- ${descriptionLabel}${colon(locale).trimEnd()}`, ...action.description.split(/\r?\n/).map((line) => `  ${line}`)]
      : [`- ${descriptionLabel}${colon(locale)}${EMPTY}`];
    const item = (key: MessageKey, items: readonly string[]) => `- ${t(key)}${colon(locale)}${list(items)}`;
    lines.push(
      `## ${t('assistantContext.chosenAction', { reference: action.reference, title: action.title })}`,
      '',
      ...description,
      item('assistantContext.concernedStakeholders', action.stakeholders),
      item(
        'assistantContext.linkedTickets',
        action.links.tickets.map((l) => `${t(`linkSide.${l.side}`)} ${l.reference}`),
      ),
      item('assistantContext.linkedNeeds', action.links.needs),
      item('assistantContext.linkedRequirements', action.links.requirements),
      item('assistantContext.linkedPages', action.links.pages),
      '',
    );
  }

  // Exigences du brouillon Gherkin : langue, Contexte, scénarios existants (ticket 07, point 3).
  const indented = (text: string, pad: string) => text.split(/\r?\n/).map((line) => `${pad}${line}`);
  for (const requirement of data.chosenRequirements) {
    const background = requirement.background?.trim()
      ? [`- ${t('assistantContext.background')}${colon(locale).trimEnd()}`, ...indented(requirement.background, '  ')]
      : [`- ${t('assistantContext.background')}${colon(locale)}${EMPTY}`];
    const scenarios = requirement.scenarios.length
      ? [
          `- ${t('assistantContext.existingScenarios')}${colon(locale).trimEnd()}`,
          ...requirement.scenarios.flatMap((s) => [`  - ${s.reference} — ${s.title}`, ...(s.text.trim() ? indented(s.text, '    ') : [])]),
        ]
      : [`- ${t('assistantContext.existingScenarios')}${colon(locale)}${EMPTY}`];
    lines.push(
      `## ${t('assistantContext.chosenRequirement', { reference: requirement.reference, title: requirement.title })}`,
      '',
      `- ${t('assistantContext.featureLanguage')}${colon(locale)}${t(`gherkinLanguage.${requirement.language}`)}`,
      ...background,
      ...scenarios,
      '',
    );
  }

  return lines.join('\n');
}

/**
 * Les titres d'une page descendent de deux niveaux : dans les données lues, « # »
 * est l'initiative et « ## » une rubrique.
 */
const PAGE_HEADING_SHIFT = 2;

/** Texte d'une ligne : texte et retours à la ligne, sans mise en forme ni lien. */
function inlineText(node: PageNode): string {
  if (node.type === 'text') return node.text ?? '';
  if (node.type === 'hardBreak') return '\n';
  return (node.content ?? []).map(inlineText).join('');
}

/** Cellule de tableau sur une seule ligne, « | » échappé. */
const cellText = (node: PageNode) =>
  pageBlocks(node.content ?? [], 0)
    .join(' ')
    .replace(/\s*\n\s*/g, ' ')
    .replace(/\|/g, '\\|');

/** Blocs du contenu, chacun sur une ou plusieurs lignes ; `indent` : profondeur d'une liste imbriquée. */
function pageBlocks(nodes: readonly PageNode[], indent: number): string[] {
  const pad = '  '.repeat(indent);
  const blocks: string[] = [];
  for (const node of nodes) {
    switch (node.type) {
      case 'paragraph': {
        const line = inlineText(node);
        if (line.trim()) blocks.push(line.split('\n').map((l) => pad + l).join('\n'));
        break;
      }
      case 'heading': {
        const level = typeof node.attrs?.level === 'number' ? node.attrs.level : 1;
        const line = inlineText(node).replace(/\n/g, ' ');
        if (line.trim()) blocks.push(`${'#'.repeat(level + PAGE_HEADING_SHIFT)} ${line}`);
        break;
      }
      case 'bulletList':
      case 'orderedList': {
        const start = node.type === 'orderedList' && typeof node.attrs?.start === 'number' ? node.attrs.start : 1;
        const lines = (node.content ?? []).map((listItem, index) => {
          const marker = node.type === 'bulletList' ? '- ' : `${start + index}. `;
          // Premier bloc après la puce ; les suivants (sous-liste, autre paragraphe) en retrait.
          const [first = '', ...rest] = pageBlocks(listItem.content ?? [], 0);
          const nested = rest.map((block) =>
            block
              .split('\n')
              .map((l) => `${pad}  ${l}`)
              .join('\n'),
          );
          return [pad + marker + first.split('\n').join(`\n${pad}  `), ...nested].join('\n');
        });
        if (lines.length) blocks.push(lines.join('\n'));
        break;
      }
      case 'table': {
        const rows = (node.content ?? []).map((row) => `| ${(row.content ?? []).map(cellText).join(' | ')} |`);
        const first = node.content?.[0]?.content ?? [];
        // Ligne d'en-tête seulement si la page en a une : la ligne de séparation la suit
        // (décision de la responsable du 29.11.2026).
        const header = first.length > 0 && first.every((c) => c.type === 'tableHeader');
        if (rows.length) blocks.push((header ? [rows[0], `|${' --- |'.repeat(first.length)}`, ...rows.slice(1)] : rows).join('\n'));
        break;
      }
      // Les images ne sont jamais transmises (AS15).
      case 'image':
        break;
      default:
        blocks.push(...pageBlocks(node.content ?? [], indent));
    }
  }
  return blocks;
}

/**
 * Contenu d'une page (JSON de Tiptap, ADR-0019) en texte lisible pour
 * l'assistant : titres, listes et tableaux en Markdown, jamais le JSON brut.
 * C'est ce texte qui entre dans les données lues, donc dans l'estimation (AS21).
 */
export function pageReadableText(doc: PageNode | null): string {
  return doc ? pageBlocks(doc.content ?? [], 0).join('\n\n') : '';
}

/** Deux-points selon la typographie de la langue : « : » en français, « : » collé en anglais. */
const colon = (locale: Locale) => (locale === 'fr' ? ' : ' : ': ');

/** Corps de `POST /v1/runs` (AS27, AS36 bis), dans la langue d'ACTA de l'auteur (AS28). */
export interface HermesRunRequest {
  /** Instructions générales, ajoutées au prompt système de Hermes. */
  instructions: string;
  /** Données lues entre balises, instruction de l'usage, consigne de mise en forme. */
  input: string;
  /** Session propre à la demande, supprimée ensuite (AS37). */
  session_id: string;
  /** Réglage de réflexion toujours explicite : sans lui, Hermes réfléchit (ticket 10). */
  model_options: { reasoning: { enabled: boolean } };
}

/** Session Hermes d'une demande. */
export const hermesSessionId = (requestId: string) => `acta-${requestId}`;

/** Ce que porte le message : les données lues, ou la question libre, qui n'en transmet aucune (AS11). */
export type HermesRunContent =
  | {
      usage: Exclude<ReadingAssistantUsage & OfferedAssistantUsage, PageAssistantUsage | ActionAssistantUsage | RequirementAssistantUsage>;
      /** Texte des données lues (assistantContextText). */
      data: string;
    }
  | {
      usage: RequirementAssistantUsage;
      data: string;
      /** Références des exigences choisies, dans l'ordre de la demande, nommées dans l'instruction (AS29). */
      requirements: string[];
      /** Langue du brouillon, celle de la première exigence choisie (AS29b, gherkinDraftLanguage). */
      language: Locale;
    }
  | {
      usage: ActionAssistantUsage;
      data: string;
      /** Référence de l'action à préparer, nommée dans l'instruction (AS29). */
      action: string;
    }
  | {
      usage: PageAssistantUsage;
      data: string;
      /** Références des pages choisies, dans l'ordre de la demande, nommées dans l'instruction (AS29). */
      pages: string[];
    }
  | {
      usage: 'free_question';
      /** Texte de l'auteur, transmis tel quel (AS18). */
      question: string;
    };

/** Mots-clés Gherkin cités par l'instruction du brouillon, selon la langue de la fonctionnalité (AS29). */
export const GHERKIN_DRAFT_KEYWORDS: Record<Locale, string> = {
  fr: 'Fonctionnalité, Contexte, Scénario, Soit, Quand, Alors, Et, Mais',
  en: 'Feature, Background, Scenario, Given, When, Then, And, But',
};

/** « A », « A et B », « A, B et C » (en anglais « and »). */
export function enumeration(locale: Locale, items: readonly string[]): string {
  if (items.length <= 1) return items.join('');
  return `${items.slice(0, -1).join(', ')} ${translate(locale, 'assistant.and')} ${items.at(-1)}`;
}

/** Instruction de l'usage (AS29), les références des éléments choisis remplacées par ACTA. */
function usageInstruction(locale: Locale, content: Exclude<HermesRunContent, { usage: 'free_question' }>): string {
  if (content.usage === 'review_page') return translate(locale, 'assistantInstructions.review_page', { page: content.pages[0] ?? '' });
  if (content.usage === 'check_traceability') {
    const [page1 = '', page2] = content.pages;
    return page2
      ? translate(locale, 'assistantInstructions.check_traceability_two', { page1, page2 })
      : translate(locale, 'assistantInstructions.check_traceability', { page: page1 });
  }
  if (content.usage === 'prepare_workshop') return translate(locale, 'assistantInstructions.prepare_workshop', { action: content.action });
  if (content.usage === 'draft_gherkin') {
    return translate(locale, 'assistantInstructions.draft_gherkin', {
      requirements: enumeration(locale, content.requirements),
      language: translate(locale, `gherkinLanguage.${content.language}`),
      keywords: GHERKIN_DRAFT_KEYWORDS[content.language],
    });
  }
  return translate(locale, `assistantInstructions.${content.usage}`);
}

export function hermesRunRequest({
  requestId,
  locale,
  mode,
  ...content
}: { requestId: string; locale: Locale; mode: AssistantMode } & HermesRunContent): HermesRunRequest {
  // Placée en fin de message, elle l'emporte sur la consigne de texte brut de Hermes (AS27).
  const format = translate(locale, 'assistantInstructions.format');
  let instructions: string;
  let input: string[];
  if (content.usage === 'free_question') {
    // Instructions générales propres ; la consigne de mise en forme suit la question (AS27, AS28).
    instructions = translate(locale, 'assistantInstructions.generalFreeQuestion');
    input = [`<question>${content.question}</question>`, format];
  } else {
    const tag = translate(locale, 'assistantInstructions.dataTag');
    instructions = translate(locale, 'assistantInstructions.general');
    input = [`<${tag}>\n${content.data}\n</${tag}>`, usageInstruction(locale, content), format];
  }
  return {
    instructions,
    input: input.join('\n\n'),
    session_id: hermesSessionId(requestId),
    // Réponse rapide sans réflexion, approfondie avec réflexion (AS13).
    model_options: { reasoning: { enabled: mode === 'thorough' } },
  };
}
