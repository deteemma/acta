// Rejeu des guides de l'assistant (AO52) : données d'une initiative fictive, mises en
// forme par les fonctions mêmes d'ACTA (@app/shared), comme l'avis d'orientation les lit
// (api/src/assistant/orientation-reading.service.ts et assistant-context.service.ts).
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const DIR = dirname(fileURLToPath(import.meta.url));
export const ROOT = join(DIR, '..', '..');
// @app/shared compilé (pnpm --filter @app/shared build), chargé depuis l'API qui en dépend.
const sharedEntry = createRequire(join(ROOT, 'api', 'package.json')).resolve('@app/shared');
export const shared = await import(pathToFileURL(sharedEntry).href);
const {
  assistantContextText,
  babokSectionLabel,
  babokRequirementStatuses,
  CLOSED_TICKET_STATUSES,
  deliveredTicketTypes,
  orientationThemesText,
  parseAssistantGuide,
  questioningDataText,
  requirementStatusLabel,
  suggestActions,
  suggestedActionText,
  themeContents,
  ticketStatusLabel,
  ticketTypeLabel,
} = shared;

/** Guide versé au dépôt (shared/assistant-guides). */
export const readGuide = (file) => parseAssistantGuide(readFileSync(join(ROOT, 'shared', 'assistant-guides', file), 'utf8'));

/** Corps de l'appel à Ollama, sans la taille de contexte : appeler.mjs la lit dans le modèle (ADR-0036). */
export const chatRequest = ({ messages, format }) =>
  JSON.stringify({ model: process.env.OLLAMA_MODEL ?? 'batiai/gemma4-26b:iq4', stream: false, think: false, format, messages });

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));

/** Référentiel BABOK relevé dans la base locale par preparer-babok.sh (même forme que BabokService.load). */
export function loadBabok() {
  const raw = readFileSync(join(DIR, 'sortie', 'babok-brut.txt'), 'utf8');
  const { b } = JSON.parse(raw.split('\n').find((l) => l.startsWith('{"b"')));
  const element = (r) => ({ id: r.id, section: r.section, name: { en: r.name_en, fr: r.name_fr }, summary: { en: r.summary_en, fr: r.summary_fr } });
  return {
    knowledgeAreas: b.ka.map((r) => ({ kind: 'knowledgeArea', ...element(r) })),
    tasks: b.tasks.map((r) => ({
      kind: 'task',
      ...element(r),
      knowledgeAreaId: r.knowledge_area_id,
      techniqueIds: b.links.filter((l) => l.task_id === r.id).map((l) => l.technique_id),
    })),
    techniques: b.techniques.map((r) => ({ kind: 'technique', ...element(r) })),
    agile: { principles: [], horizons: [], techniques: [] },
  };
}

/** L'initiative fictive `name` (initiatives/{name}.json), lue comme l'avis d'orientation et la séance la lisent. */
export function readInitiative(name, babok, locale = 'fr') {
  const i = readJson(join(DIR, 'initiatives', `${name}.json`));
  const types = deliveredTicketTypes();
  const statuses = babokRequirementStatuses();
  const stakeholderNames = new Map(i.stakeholders.map((s) => [s.id, s.name]));
  const needReferences = new Map(i.needs.map((n) => [n.id, n.reference]));
  const label = (list, id) => {
    const found = list.find((e) => e.id === id);
    return found ? `${babokSectionLabel(found, locale)} ${found.name[locale]}` : null;
  };
  const actions = i.tickets.filter((t) => t.type === 'action');
  const suggestionContext = {
    now: i.now,
    today: i.today,
    initiative: { archived: false, analysisApproach: i.initiative.analysisApproach, plannedEndDate: i.initiative.plannedEndDate },
    ticketTypes: types,
    actions: actions.map((a) => ({ taskId: a.taskId, status: a.status, suggestionKey: null, stakeholderIds: a.stakeholderIds })),
    stakeholders: i.stakeholders,
    needs: i.needs.map((n) => ({ id: n.id, stakeholderIds: n.stakeholderIds })),
    requirements: i.requirements.map((r) => ({ id: r.id, status: r.status, statusSince: r.statusSince, stakeholderIds: r.stakeholderIds, needIds: r.needIds })),
    dismissedKeys: [],
  };
  const suggested = suggestActions(babok, suggestionContext);
  const covered = new Set(actions.map((a) => a.taskId));
  const context = {
    initiativeSent: true,
    now: i.now,
    today: i.today,
    initiative: { ...i.initiative, archived: false },
    stakeholders: i.stakeholders.map(({ id, name, roles, influence, interest }) => ({ id, name, roles, influence, interest })),
    needs: i.needs.map((n) => ({ reference: n.reference, title: n.title, nature: n.nature, description: n.description, sources: n.stakeholderIds.map((id) => stakeholderNames.get(id)) })),
    requirements: i.requirements.map((r) => ({
      reference: r.reference,
      title: r.title,
      type: r.type,
      subtype: r.subtype,
      status: requirementStatusLabel(statuses, r.status, locale),
      statusSince: r.statusSince,
      statement: r.statement,
      parent: r.parent,
      needs: r.needIds.map((id) => needReferences.get(id)).sort(),
      sources: r.stakeholderIds.map((id) => stakeholderNames.get(id)),
    })),
    tickets: i.tickets.map((t) => {
      const closed = (CLOSED_TICKET_STATUSES[t.type] ?? []).includes(t.status);
      return {
        reference: t.reference,
        typeCode: t.type,
        type: ticketTypeLabel(types, t.type, locale),
        title: t.title,
        status: ticketStatusLabel(types, t.type, t.status, locale),
        closed,
        dueDate: t.dueDate,
        assignee: t.assignee,
        epic: null,
        task: label(babok.tasks, t.taskId),
        technique: label(babok.techniques, t.techniqueId),
        description: closed ? null : t.description,
      };
    }),
    suggestedActions: suggested.map((s) => ({ ...suggestedActionText(babok, locale, s), key: s.key })),
    pages: i.pages.map(({ reference, title, parent }) => ({ reference, title, parent })),
    babok: { tasks: babok.tasks.map((t) => ({ id: t.id, label: label(babok.tasks, t.id), covered: covered.has(t.id) })), agileHorizons: null },
    chosenPages: [],
    chosenAction: null,
    chosenRequirements: [],
  };
  const contents = themeContents({
    stakeholders: i.stakeholders,
    needs: i.needs,
    requirements: i.requirements,
    scenarios: [],
    tickets: i.tickets.map((t) => ({ id: t.id, reference: t.reference, type: t.type })),
    actions: actions.map((a) => ({ id: a.id, taskId: a.taskId })),
    pages: i.pages.map((p) => ({ id: p.id, reference: p.reference, taskId: p.taskId ?? null, templateId: p.templateId ?? null })),
  });
  return {
    locale,
    text: `${assistantContextText(locale, context)}\n\n${orientationThemesText(locale, contents)}`,
    /** Ce que lit une séance sur ce thème (AO37). */
    sessionText: (theme) => questioningDataText(locale, context, contents, theme),
    reading: {
      taskIds: babok.tasks.map((t) => t.id),
      techniqueIds: babok.techniques.map((t) => t.id),
      suggestedActions: suggested,
      stakeholders: i.stakeholders.map(({ id, name }) => ({ id, name })),
      needs: i.needs.map(({ id, reference }) => ({ id, reference })),
      requirements: i.requirements.map(({ id, reference }) => ({ id, reference })),
    },
  };
}
