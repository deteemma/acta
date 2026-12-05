import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeRefusals,
  addPendingCreation,
  creationRefused,
  creationSent,
  nextPendingCreation,
  pendingActions,
  readPendingCreations,
  sendFailureOutcome,
  startSending,
} from './pending-creations.js';
import { selectMyActions } from './actions.js';
import { deliveredTicketTypes } from './ticket-type-catalog.js';

const initiative = { id: 'i1', code: 'ACME', name: 'Refonte' };
const creation = (id: string, savedAt: string) => ({ id, initiative, title: `Action ${id}`, taskId: '4.1', savedAt });

test('créations envoyées dans l’ordre de saisie, la plus ancienne d’abord (HL19)', () => {
  let state = addPendingCreation(null, 'alice', creation('b', '2026-12-05T10:05:00.000Z'));
  state = addPendingCreation(state, 'alice', creation('a', '2026-12-05T10:00:00.000Z'));
  assert.equal(state.pending.length, 2);
  assert.equal(nextPendingCreation(state)?.id, 'a');
  assert.equal(nextPendingCreation({ ...state, pending: [] }), null);
  assert.equal(nextPendingCreation(null), null);
});

test('création d’un autre utilisateur que celui du téléphone : le contenu du précédent ne s’y mêle pas (HL12)', () => {
  const alice = addPendingCreation(null, 'alice', creation('a', '2026-12-05T10:00:00.000Z'));
  const bob = addPendingCreation(alice, 'bob', creation('b', '2026-12-05T10:05:00.000Z'));
  assert.equal(bob.owner, 'bob');
  assert.deepEqual(
    bob.pending.map((p) => p.id),
    ['b'],
  );
});

const twoPending = () =>
  addPendingCreation(
    addPendingCreation(null, 'alice', creation('a', '2026-12-05T10:00:00.000Z')),
    'alice',
    creation('b', '2026-12-05T10:05:00.000Z'),
  );

test('création envoyée : elle quitte les créations en attente et compte parmi les envoyées (HL23)', () => {
  const state = creationSent(startSending(twoPending()), 'a');
  assert.deepEqual(
    state.pending.map((p) => p.id),
    ['b'],
  );
  assert.equal(state.sent, 1);
  assert.deepEqual(state.refused, []);
});

test('création refusée : elle quitte le téléphone, son avis rappelle titre et initiative ; les suivantes partent encore (HL19, HL20)', () => {
  let state = creationRefused(startSending(twoPending()), 'a', 'archived');
  assert.deepEqual(state.refused, [{ id: 'a', title: 'Action a', initiative, reason: 'archived' }]);
  assert.equal(nextPendingCreation(state)?.id, 'b');
  state = creationSent(state, 'b');
  assert.equal(state.pending.length, 0);
  assert.equal(state.sent, 1);
});

test('« Compris » : les refus sont lus, le compte des envoyées repart de zéro (HL23)', () => {
  const state = acknowledgeRefusals(creationSent(creationRefused(startSending(twoPending()), 'a', 'noAccess'), 'b'));
  assert.deepEqual(state.refused, []);
  assert.equal(state.sent, 0);
});

test('refus non lus : les envois suivants s’ajoutent au compte affiché avec eux (HL23)', () => {
  let state = creationRefused(startSending(twoPending()), 'a', 'noAccess');
  state = creationSent(startSending(state), 'b');
  assert.equal(state.refused.length, 1);
  assert.equal(state.sent, 1);
});

test('nouvel envoi sans refus non lu : les envois précédents ne sont plus comptés (HL23)', () => {
  const sentBefore = creationSent(startSending(twoPending()), 'a');
  assert.equal(startSending(sentBefore).sent, 0);
});

test('relecture sur le téléphone : créations et refus non lus gardés d’une relance à l’autre', () => {
  const state = creationRefused(twoPending(), 'a', 'refused');
  assert.deepEqual(readPendingCreations(JSON.stringify(state)), state);
});

test('relecture : un fichier illisible ou incomplet ne donne rien', () => {
  assert.equal(readPendingCreations('{'), null);
  assert.equal(readPendingCreations('null'), null);
  assert.equal(readPendingCreations(JSON.stringify({ owner: 'alice', pending: [] })), null);
});

const me = { userId: 'alice', email: 'alice@exemple.test', displayName: 'Alice Martin' };

test('dans « Mes actions », sans référence, au statut de départ, avec moi comme responsable (HL17)', () => {
  const action = pendingActions(twoPending(), [], me)[0]!;
  assert.equal(action.id, 'a');
  assert.equal(action.reference, '');
  assert.equal(action.title, 'Action a');
  assert.equal(action.taskId, '4.1');
  assert.equal(action.status, 'todo');
  assert.equal(action.initiative.code, 'ACME');
  assert.equal(action.initiative.name, 'Refonte');
  assert.deepEqual(action.assignee, { ...me, eligible: true });
  assert.equal(action.dueDate, null);
});

test('à sa place habituelle : sans échéance, après les actions plus anciennes sans échéance (HL17)', () => {
  const a = pendingActions(twoPending(), [], me)[0]!;
  const older = { ...a, id: 'x', createdAt: '2026-12-01T00:00:00.000Z' };
  const due = { ...a, id: 'y', dueDate: '2026-12-31' };
  const shown = selectMyActions(deliveredTicketTypes(), [older, due, ...pendingActions(twoPending(), [], me)]);
  assert.deepEqual(
    shown.map((s) => s.id),
    ['y', 'x', 'a', 'b'],
  );
});

test('envoyée mais encore gardée (réponse perdue) et déjà dans la copie : pas de doublon', () => {
  const a = pendingActions(twoPending(), [], me)[0]!;
  assert.deepEqual(
    pendingActions(twoPending(), [a], me).map((p) => p.id),
    ['b'],
  );
  assert.deepEqual(pendingActions(null, [], me), []);
});

test('refus distingués par l’API : accès retiré ou initiative supprimée, rôle lecteur, initiative archivée (HL20)', () => {
  assert.deepEqual(sendFailureOutcome({ status: 404 }), { kind: 'refused', reason: 'noAccess' });
  assert.deepEqual(sendFailureOutcome({ status: 403 }), { kind: 'refused', reason: 'noLongerAllowed' });
  assert.deepEqual(sendFailureOutcome({ status: 403, refusal: 'initiativeArchived' }), {
    kind: 'refused',
    reason: 'archived',
  });
});

test('tout autre refus (titre ou tâche invalide, identifiant déjà pris) : refus générique (HL20)', () => {
  assert.deepEqual(sendFailureOutcome({ status: 400 }), { kind: 'refused', reason: 'refused' });
  assert.deepEqual(sendFailureOutcome({ status: 400, refusal: 'unknownBabokElement' }), {
    kind: 'refused',
    reason: 'refused',
  });
  assert.deepEqual(sendFailureOutcome({ status: 409 }), { kind: 'refused', reason: 'refused' });
});

test('connexion expirée, serveur en panne ou pas de réponse : pas un refus, la création reste en attente (HL18)', () => {
  for (const status of [401, 408, 429, 500, 502, 503]) {
    assert.deepEqual(sendFailureOutcome({ status }), { kind: 'keep' }, String(status));
  }
  assert.deepEqual(sendFailureOutcome('noResponse'), { kind: 'keep' });
});
