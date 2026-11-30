// Signal « L'initiative a changé depuis cet avis » (AS19, ticket 07 point 8,
// ticket 18). Au passage En cours, l'API note une empreinte de chaque élément
// transmis (readElements) ; à l'affichage de l'avis, elle relit l'initiative avec
// les droits de l'auteur et compare (assistantChanges). Seul compte ce qui a été
// transmis : un retour à l'identique éteint le signal (décision du 29.11.2026).
import type { AssistantContext } from './assistant-context.js';
import { type AssistantRequestStatus, type AssistantUsage, readsData } from './assistant-requests.js';
import { type Locale, translate } from './i18n.js';

/**
 * Le signal porte sur un avis (Répondue), jamais sur celui d'une question libre
 * qui ne transmet rien (AS11, AS19) ; avec des données jointes, il ne compte que
 * ce qui a été transmis (AS42).
 */
export const hasChangeSignal = (
  status: AssistantRequestStatus,
  request: { usage: AssistantUsage; elementIds: readonly string[]; initiativeSent: boolean },
): boolean => status === 'answered' && readsData(request);

/**
 * Éléments qui déclenchent le signal. Les actions suggérées, la couverture BABOK
 * et les faits calculés n'en font pas partie : ils découlent des autres éléments
 * et du passage du temps (décision du 29.11.2026).
 */
export const READ_ELEMENT_KINDS = ['initiative', 'stakeholder', 'need', 'requirement', 'ticket', 'page', 'scenario'] as const;
export type ReadElementKind = (typeof READ_ELEMENT_KINDS)[number];

/** Empreinte d'un élément transmis, conservée avec la demande. */
export interface ReadElement {
  kind: ReadElementKind;
  /** Identité stable : la référence, l'identifiant d'une partie prenante, « initiative » pour la fiche. */
  key: string;
  /** Ce que le signal nomme : la référence, le nom d'une partie prenante. */
  label: string;
  /** Ticket : code de son type, pour l'accord (ticketIsFeminine). */
  ticketType?: string;
  /** Exigence choisie pour le Gherkin : ses scénarios, dans l'ordre transmis. */
  scenarioOrder?: string[];
  fingerprint: string;
}

/**
 * Scénarios réordonnés : parmi ceux présents avant comme après, l'ordre a changé.
 * Un ajout ou une suppression est déjà nommé par le scénario (décision du 29.11.2026).
 */
function reordered(before: readonly string[] = [], after: readonly string[] = []): boolean {
  const kept = (list: readonly string[], other: readonly string[]) => list.filter((r) => other.includes(r)).join('\n');
  return kept(before, after) !== kept(after, before);
}

export type AssistantChangeKind = 'modified' | 'added' | 'deleted';

export interface AssistantChange {
  element: ReadElementKind;
  label: string;
  /** Ticket : code de son type, pour l'accord. */
  ticketType?: string;
  change: AssistantChangeKind;
}

/**
 * Hachage non cryptographique (cyrb53) : il distingue deux états, sans rien
 * protéger. Le même code tourne dans l'API, le web et le téléphone.
 */
function hash(value: unknown): string {
  const text = JSON.stringify(value);
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    h1 = Math.imul(h1 ^ code, 2654435761);
    h2 = Math.imul(h2 ^ code, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
}

/** Les éléments transmis et leur empreinte, dans l'ordre des données lues. */
export function readElements(data: AssistantContext): ReadElement[] {
  const element = (kind: ReadElementKind, key: string, label: string, value: unknown): ReadElement => ({
    kind,
    key,
    label,
    fingerprint: hash(value),
  });
  // La fiche, membres compris ; « fiche de l'initiative » dans le signal. Sans
  // l'initiative (AS41), elle n'est pas transmise et ne compte pas.
  const elements: ReadElement[] = data.initiativeSent ? [element('initiative', 'initiative', data.initiative.code, data.initiative)] : [];
  for (const { id, ...stakeholder } of data.stakeholders) elements.push(element('stakeholder', id, stakeholder.name, stakeholder));
  for (const need of data.needs) elements.push(element('need', need.reference, need.reference, need));
  // Exigence choisie pour le Gherkin : sa langue et son Contexte s'y ajoutent ; ses scénarios sont nommés à part.
  const chosenRequirement = new Map(data.chosenRequirements.map((r) => [r.reference, r]));
  // La date du statut est écartée : sans historique, elle suit l'instant de la lecture,
  // et un changement de statut se voit déjà par le statut (AS19, le temps ne compte pas).
  for (const requirement of data.requirements) {
    const { reference, title, type, subtype, status, statement, parent, needs, sources } = requirement;
    const transmitted = { reference, title, type, subtype, status, statement, parent, needs, sources };
    const chosen = chosenRequirement.get(reference);
    const value = chosen ? { ...transmitted, language: chosen.language, background: chosen.background } : transmitted;
    const read = element('requirement', requirement.reference, requirement.reference, value);
    elements.push(chosen ? { ...read, scenarioOrder: chosen.scenarios.map((s) => s.reference) } : read);
  }
  // Action à préparer : sa description, même fermée, ses parties prenantes concernées et ses liens.
  const action = data.chosenAction;
  for (const ticket of data.tickets) {
    const chosen = action?.reference === ticket.reference;
    const value = chosen ? { ...ticket, chosen: { description: action.description, stakeholders: action.stakeholders, links: action.links } } : ticket;
    elements.push({ ...element('ticket', ticket.reference, ticket.reference, value), ticketType: ticket.typeCode });
  }
  // Page de la seule liste : son titre (AS19) ; page choisie : tout ce qui est transmis,
  // sa place dans la liste comprise, son dernier enregistrement et ses liens.
  const chosenPage = new Map(data.chosenPages.map((p) => [p.reference, p]));
  for (const page of data.pages) {
    const chosen = chosenPage.get(page.reference);
    const value = chosen ? { title: chosen.title, parent: page.parent, content: chosen.content, links: chosen.links } : { title: page.title };
    elements.push(element('page', page.reference, page.reference, value));
  }
  // Sans l'initiative (AS41), pas de liste des pages : seules comptent les pages
  // choisies, leur dernier enregistrement et leurs liens.
  if (!data.initiativeSent) {
    for (const chosen of data.chosenPages) {
      elements.push(element('page', chosen.reference, chosen.reference, { title: chosen.title, content: chosen.content, links: chosen.links }));
    }
  }
  for (const requirement of data.chosenRequirements) {
    for (const scenario of requirement.scenarios) elements.push(element('scenario', scenario.reference, scenario.reference, scenario));
  }
  return elements;
}

/** Ce qui a changé entre la lecture et maintenant, par nature d'élément (AS19). */
export function assistantChanges(before: readonly ReadElement[], after: readonly ReadElement[]): AssistantChange[] {
  const id = (e: ReadElement) => `${e.kind}:${e.key}`;
  const current = new Map(after.map((e) => [id(e), e]));
  const previous = new Set(before.map(id));
  const changes: AssistantChange[] = [];
  const change = (e: ReadElement, kind: AssistantChangeKind): AssistantChange => ({
    element: e.kind,
    label: e.label,
    ...(e.ticketType !== undefined && { ticketType: e.ticketType }),
    change: kind,
  });
  for (const kind of READ_ELEMENT_KINDS) {
    for (const old of before.filter((e) => e.kind === kind)) {
      const latest = current.get(id(old));
      if (!latest) changes.push(change(old, 'deleted'));
      else if (latest.fingerprint !== old.fingerprint || reordered(old.scenarioOrder, latest.scenarioOrder)) {
        changes.push(change(latest, 'modified'));
      }
    }
    for (const added of after.filter((e) => e.kind === kind && !previous.has(id(e)))) changes.push(change(added, 'added'));
  }
  return changes;
}

/** Genre grammatical de l'élément, pour l'accord en français (ticket 08). */
const FEMININE: Record<ReadElementKind, boolean> = {
  initiative: true,
  stakeholder: true,
  need: false,
  requirement: true,
  ticket: false,
  page: true,
  scenario: false,
};

/**
 * Types livrés au féminin : une action, une question, une décision, une demande de
 * changement ; un risque, un Epic et les types ajoutés au masculin (décision du 29.11.2026).
 */
const FEMININE_TICKET_TYPES: readonly string[] = ['action', 'question', 'decision', 'change_request'];

const isFeminine = (c: AssistantChange) =>
  c.element === 'ticket' ? FEMININE_TICKET_TYPES.includes(c.ticketType ?? '') : FEMININE[c.element];

/** « L'initiative a changé depuis cet avis : P-003 modifiée, EX-012 ajoutée, T-020 supprimé. » ; null sans changement. */
export function assistantChangesText(locale: Locale, changes: readonly AssistantChange[]): string | null {
  if (changes.length === 0) return null;
  const items = changes.map((c) =>
    translate(locale, `assistantChange.${isFeminine(c) ? 'feminine' : 'masculine'}.${c.change}`, {
      label: c.element === 'initiative' ? translate(locale, 'assistantChange.initiative') : c.label,
    }),
  );
  return translate(locale, 'assistant.changed', { changes: items.join(', ') });
}
