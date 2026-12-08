import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ACTION_DESCRIPTION_MAX_LENGTH,
  ACTION_STATUSES,
  type ActionDto,
  DEFAULT_ACTION_STATUS,
  canBeAssignee,
  canCreateActionIn,
  agileTechniqueInput,
  createActionSchema,
  isOpenAction,
  isSameActionCreation,
  selectMyActions,
  techniqueChoices,
  toggleActionStatus,
  updateActionSchema,
} from './actions.js';
import type { BabokDto } from './babok.js';
import { checkTicketFields } from './tickets.js';
import { deliveredTicketTypes } from './ticket-type-catalog.js';
const types = deliveredTicketTypes();

const person = (userId: string) => ({ userId, email: `${userId}@exemple.test`, displayName: userId });

/** Action d'exemple ; seuls les champs utiles au test changent. */
function action(fields: Partial<ActionDto> & { id: string }): ActionDto {
  return {
    initiative: { id: 'crm', code: 'CRM', name: 'CRM', archived: false, myRole: 'contributor', agileExtensionEnabled: false },
    reference: 'CRM-AC-001',
    title: fields.id,
    description: null,
    taskId: '4.1',
    techniqueId: null,
    agileTechniqueId: null,
    assignee: { ...person('alice'), eligible: true },
    assignedBy: person('alice'),
    assignedAt: '2026-10-01T08:00:00.000Z',
    dueDate: null,
    epic: null,
    status: 'todo',
    stakeholders: [],
    needs: [],
    requirements: [],
    createdAt: '2026-10-01T08:00:00.000Z',
    createdBy: person('alice'),
    updatedAt: '2026-10-01T08:00:00.000Z',
    updatedBy: person('alice'),
    ...fields,
  };
}

const ids = (actions: ActionDto[]) => actions.map((a) => a.id);

test('statut de départ par défaut : « À faire », le premier statut livré (HL51)', () => {
  assert.equal(DEFAULT_ACTION_STATUS, 'todo');
  assert.equal(ACTION_STATUSES[0], DEFAULT_ACTION_STATUS);
});

test('« Mes actions » par défaut : les statuts non fermés (À faire, En cours, En attente)', () => {
  const actions = [
    action({ id: 'a', status: 'todo' }),
    action({ id: 'b', status: 'in_progress' }),
    action({ id: 'c', status: 'done' }),
    action({ id: 'd', status: 'cancelled' }),
    action({ id: 'e', status: 'on_hold' }),
  ];
  assert.deepEqual(ids(selectMyActions(types, actions)), ['a', 'b', 'e']);
});

const archivedInitiative = { id: 'old', code: 'OLD', name: 'Ancienne', archived: true, myRole: 'contributor' as const, agileExtensionEnabled: false };

test('« Mes actions » : initiative archivée masquée, sauf filtre sur cette initiative', () => {
  const actions = [action({ id: 'a' }), action({ id: 'b', initiative: archivedInitiative })];
  assert.deepEqual(ids(selectMyActions(types, actions)), ['a']);
  assert.deepEqual(ids(selectMyActions(types, actions, { initiativeId: 'old' })), ['b']);
});

test('« Mes actions » : filtre par initiative et par statuts choisis', () => {
  const other = { id: 'erp', code: 'ERP', name: 'ERP', archived: false, myRole: 'owner' as const, agileExtensionEnabled: false };
  const actions = [
    action({ id: 'a', status: 'done' }),
    action({ id: 'b', status: 'done', initiative: other }),
    action({ id: 'c', status: 'todo' }),
  ];
  assert.deepEqual(ids(selectMyActions(types, actions, { initiativeId: 'crm', statuses: ['done'] })), ['a']);
});

test('« Mes actions » : triées par échéance la plus proche, sans échéance en dernier', () => {
  const actions = [
    action({ id: 'sans', dueDate: null }),
    action({ id: 'decembre', dueDate: '2026-12-01' }),
    action({ id: 'novembre', dueDate: '2026-11-15' }),
    action({ id: 'passee', dueDate: '2026-09-30' }),
  ];
  assert.deepEqual(ids(selectMyActions(types, actions)), ['passee', 'novembre', 'decembre', 'sans']);
});

test('« Mes actions » : même échéance, la plus ancienne créée d’abord', () => {
  const actions = [
    action({ id: 'recente', dueDate: '2026-11-15', createdAt: '2026-10-20T08:00:00.000Z' }),
    action({ id: 'ancienne', dueDate: '2026-11-15', createdAt: '2026-10-02T08:00:00.000Z' }),
  ];
  assert.deepEqual(ids(selectMyActions(types, actions)), ['ancienne', 'recente']);
});

test('responsable : propriétaire ou contributeur, jamais lecteur', () => {
  assert.equal(canBeAssignee('owner'), true);
  assert.equal(canBeAssignee('contributor'), true);
  assert.equal(canBeAssignee('reader'), false);
  assert.equal(canBeAssignee(null), false);
});

const text = (en: string, fr: string) => ({ en, fr });
const technique = (id: string) => ({ kind: 'technique' as const, id, section: id, name: text(id, id), summary: text('…', '…') });
const babok: BabokDto = {
  knowledgeAreas: [],
  tasks: [
    { kind: 'task', id: '4.1', section: '4.1', knowledgeAreaId: '4', name: text('Prepare for Elicitation', 'Préparer l’élicitation'), summary: text('…', '…'), techniqueIds: ['10.5', '10.25'] },
  ],
  techniques: [technique('10.1'), technique('10.5'), technique('10.25'), technique('10.37')],
  agile: { principles: [], horizons: [], techniques: [] },
};

test('techniques proposées : les 50, celles de la tâche en tête, chaque groupe dans l’ordre du référentiel', () => {
  const choices = techniqueChoices(babok, '4.1');
  assert.deepEqual(choices.ofTask.map((t) => t.id), ['10.5', '10.25']);
  assert.deepEqual(choices.others.map((t) => t.id), ['10.1', '10.37']);
});

test('techniques proposées : tâche inconnue, toutes dans les autres', () => {
  const choices = techniqueChoices(babok, '9.9');
  assert.deepEqual(choices.ofTask, []);
  assert.equal(choices.others.length, 4);
});

test('création rapide : titre et tâche BABOK suffisent', () => {
  const parsed = createActionSchema.parse({ title: '  Préparer les entretiens ', taskId: '4.1' });
  assert.deepEqual(parsed, { title: 'Préparer les entretiens', taskId: '4.1' });
});

test('création depuis le téléphone : identifiant facultatif, un UUID (HL18)', () => {
  const id = '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f';
  assert.equal(createActionSchema.parse({ id, title: 'Hors ligne', taskId: '4.1' }).id, id);
  assert.equal(createActionSchema.safeParse({ id: 'pas-un-uuid', title: 'Hors ligne', taskId: '4.1' }).success, false);
});

test('second envoi de la même création : même identifiant, même auteur, même initiative (HL18, HL20)', () => {
  const existing = { type: 'action', initiativeId: 'i1', createdBy: 'alice' };
  assert.equal(isSameActionCreation(existing, { initiativeId: 'i1', userId: 'alice' }), true);
  assert.equal(isSameActionCreation(existing, { initiativeId: 'i1', userId: 'bruno' }), false);
  assert.equal(isSameActionCreation(existing, { initiativeId: 'i2', userId: 'alice' }), false);
  assert.equal(isSameActionCreation({ ...existing, type: 'epic' }, { initiativeId: 'i1', userId: 'alice' }), false);
});

test('création : la tâche BABOK est obligatoire, le titre non vide', () => {
  assert.equal(createActionSchema.safeParse({ title: 'Sans tâche' }).success, false);
  assert.equal(createActionSchema.safeParse({ title: '   ', taskId: '4.1' }).success, false);
  assert.equal(createActionSchema.safeParse({ title: 'x'.repeat(201), taskId: '4.1' }).success, false);
});

test('modification : seuls les champs fournis, statuts connus seulement (lus dans la liste des types)', () => {
  assert.deepEqual(updateActionSchema.parse({ status: 'in_progress' }), { status: 'in_progress' });
  assert.equal(updateActionSchema.safeParse({ status: '' }).success, false);
  assert.equal(checkTicketFields(types, 'action', { status: 'blocked' }, 'todo'), 'statusNotOfType');
  assert.equal(updateActionSchema.safeParse({ taskId: null }).success, false);
});

test('modification : technique et échéance facultatives, vidables', () => {
  assert.deepEqual(updateActionSchema.parse({ techniqueId: null, dueDate: null }), { techniqueId: null, dueDate: null });
  assert.deepEqual(updateActionSchema.parse({ dueDate: '2026-11-15' }), { dueDate: '2026-11-15' });
  assert.equal(updateActionSchema.safeParse({ dueDate: '15.11.2026' }).success, false);
});

test('description : 20 000 caractères au plus ; vide = pas de description', () => {
  assert.equal(ACTION_DESCRIPTION_MAX_LENGTH, 20000);
  assert.deepEqual(updateActionSchema.parse({ description: '  ' }), { description: null });
  assert.equal(updateActionSchema.safeParse({ description: 'x'.repeat(20000) }).success, true);
  assert.equal(updateActionSchema.safeParse({ description: 'x'.repeat(20001) }).success, false);
});

test('parties prenantes liées : une liste d’identifiants, chacun une seule fois, vidable', () => {
  const id = '6f1c2e0a-9b1d-4c3e-8f6a-2d4b5c6e7f80';
  assert.deepEqual(updateActionSchema.parse({ stakeholderIds: [id, id] }), { stakeholderIds: [id] });
  assert.deepEqual(updateActionSchema.parse({ stakeholderIds: [] }), { stakeholderIds: [] });
  assert.equal(updateActionSchema.safeParse({ stakeholderIds: ['Direction'] }).success, false);
  assert.deepEqual(createActionSchema.parse({ title: 'Atelier', taskId: '4.2', stakeholderIds: [id] }).stakeholderIds, [id]);
});

test('En attente n’est pas fermé ; Terminée et Annulée le sont', () => {
  assert.equal(isOpenAction(types, { status: 'todo' }), true);
  assert.equal(isOpenAction(types, { status: 'in_progress' }), true);
  assert.equal(isOpenAction(types, { status: 'on_hold' }), true);
  assert.equal(isOpenAction(types, { status: 'done' }), false);
  assert.equal(isOpenAction(types, { status: 'cancelled' }), false);
});

test('une action peut passer En attente', () => {
  assert.deepEqual(updateActionSchema.parse({ status: 'on_hold' }), { status: 'on_hold' });
});

test('filtre de « Mes actions » : cocher ou décocher un statut garde l’ordre des statuts', () => {
  assert.deepEqual(toggleActionStatus(types, ['todo', 'in_progress'], 'in_progress'), ['todo']);
  assert.deepEqual(toggleActionStatus(types, ['cancelled'], 'todo'), ['todo', 'cancelled']);
  assert.deepEqual(toggleActionStatus(types, ['todo', 'cancelled'], 'done'), ['todo', 'done', 'cancelled']);
  assert.deepEqual(toggleActionStatus(types, ['todo', 'done'], 'on_hold'), ['todo', 'on_hold', 'done']);
});

test('création rapide : initiatives où l’on peut créer une action (propriétaire ou contributeur, non archivée)', () => {
  assert.equal(canCreateActionIn({ myRole: 'owner', archivedAt: null }), true);
  assert.equal(canCreateActionIn({ myRole: 'contributor', archivedAt: null }), true);
  assert.equal(canCreateActionIn({ myRole: 'reader', archivedAt: null }), false);
  assert.equal(canCreateActionIn({ myRole: 'owner', archivedAt: '2026-10-01T08:00:00.000Z' }), false);
});


test('technique agile d’une action : une au plus, facultative, avec ou sans technique BABOK (D14)', () => {
  const created = createActionSchema.parse({ title: 'Rétro', taskId: '4.1', agileTechniqueId: 'ae-7.15' });
  assert.equal(created.agileTechniqueId, 'ae-7.15');
  assert.equal(createActionSchema.parse({ title: 'Rétro', taskId: '4.1' }).agileTechniqueId, undefined);
  assert.equal(createActionSchema.safeParse({ title: 'Rétro', taskId: '4.1', techniqueId: '10.37', agileTechniqueId: 'ae-7.15' }).success, true);
  assert.equal(createActionSchema.safeParse({ title: 'Rétro', taskId: '4.1', agileTechniqueId: ['ae-7.15', 'ae-7.16'] }).success, false);
  assert.equal(createActionSchema.safeParse({ title: 'Rétro', taskId: '4.1', agileTechniqueId: '10.37' }).success, false);
  assert.deepEqual(updateActionSchema.parse({ agileTechniqueId: null }), { agileTechniqueId: null });
  assert.deepEqual(updateActionSchema.parse({ agileTechniqueId: 'ae-7.16' }), { agileTechniqueId: 'ae-7.16' });
});

test('une action créée depuis une action suggérée n’a pas de technique agile ; elle peut en recevoir une ensuite (D16)', () => {
  assert.equal(createActionSchema.safeParse({ title: 'Suggérée', taskId: '4.1', suggestionKey: 'R1' }).success, true);
  assert.equal(
    createActionSchema.safeParse({ title: 'Suggérée', taskId: '4.1', suggestionKey: 'R1', agileTechniqueId: null }).success,
    true,
  );
  assert.equal(
    createActionSchema.safeParse({ title: 'Suggérée', taskId: '4.1', suggestionKey: 'R1', agileTechniqueId: 'ae-7.15' }).success,
    false,
  );
});

test('le champ « Technique agile » n’est proposé et envoyé que si l’Extension Agile est activée (D6, D14)', () => {
  assert.deepEqual(agileTechniqueInput({ agileExtensionEnabled: true }, 'ae-7.15'), { agileTechniqueId: 'ae-7.15' });
  assert.deepEqual(agileTechniqueInput({ agileExtensionEnabled: true }, ''), { agileTechniqueId: null });
  assert.deepEqual(agileTechniqueInput({ agileExtensionEnabled: false }, 'ae-7.15'), {});
});
