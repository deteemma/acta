import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeRefusals,
  addPendingCreation,
  creationFailureOutcome,
  creationRequest,
  nextPendingSend,
  pendingActions,
  pendingSendCount,
  readPendingSends,
  markRefused,
  markSent,
  modificationFailureOutcome,
  startSending,
} from './pending-sends.js';
import { selectMyActions } from './actions.js';
import { deliveredTicketTypes } from './ticket-type-catalog.js';

const initiative = { id: 'i1', code: 'ACME', name: 'Refonte' };
const creation = (id: string, savedAt: string) => ({
  id,
  initiative,
  title: `Action ${id}`,
  status: 'todo',
  taskId: '4.1',
  savedAt,
});

test('envois partis dans l’ordre de saisie, le premier saisi d’abord (HL46)', () => {
  let state = addPendingCreation(null, 'alice', creation('a', '2026-12-05T10:00:00.000Z'));
  state = addPendingCreation(state, 'alice', creation('b', '2026-12-05T10:05:00.000Z'));
  assert.equal(pendingSendCount(state), 2);
  assert.deepEqual(nextPendingSend(state), { kind: 'creation', ...creation('a', '2026-12-05T10:00:00.000Z') });
  assert.equal(nextPendingSend(markSent(state, 'a'))?.id, 'b');
  assert.equal(nextPendingSend(markSent(markSent(state, 'a'), 'b')), null);
  assert.equal(nextPendingSend(null), null);
  assert.equal(pendingSendCount(null), 0);
});

test('création d’un autre utilisateur que celui du téléphone : le contenu du précédent ne s’y mêle pas (HL12)', () => {
  const alice = addPendingCreation(null, 'alice', creation('a', '2026-12-05T10:00:00.000Z'));
  const bob = addPendingCreation(alice, 'bob', creation('b', '2026-12-05T10:05:00.000Z'));
  assert.equal(bob.owner, 'bob');
  assert.equal(pendingSendCount(bob), 1);
  assert.equal(nextPendingSend(bob)?.id, 'b');
});

const twoPending = () =>
  addPendingCreation(
    addPendingCreation(null, 'alice', creation('a', '2026-12-05T10:00:00.000Z')),
    'alice',
    creation('b', '2026-12-05T10:05:00.000Z'),
  );

test('envoi effectué : il quitte la file et compte parmi les effectués (HL53)', () => {
  const state = markSent(startSending(twoPending()), 'a');
  assert.equal(pendingSendCount(state), 1);
  assert.equal(nextPendingSend(state)?.id, 'b');
  assert.equal(state.sent, 1);
  assert.deepEqual(state.refused, []);
});

test('création refusée : elle quitte le téléphone, son avis rappelle titre et initiative ; les suivants partent encore (HL20, HL46)', () => {
  let state = markRefused(startSending(twoPending()), 'a', 'archived');
  assert.deepEqual(state.refused, [{ kind: 'creation', id: 'a', title: 'Action a', initiative, reason: 'archived' }]);
  assert.equal(nextPendingSend(state)?.id, 'b');
  state = markSent(state, 'b');
  assert.equal(pendingSendCount(state), 0);
  assert.equal(state.sent, 1);
});

test('« Compris » : les refus sont lus, le compte des effectués repart de zéro (HL53)', () => {
  const state = acknowledgeRefusals(markSent(markRefused(startSending(twoPending()), 'a', 'noAccess'), 'b'));
  assert.deepEqual(state.refused, []);
  assert.equal(state.sent, 0);
});

test('refus non lus : les envois suivants s’ajoutent au compte affiché avec eux (HL53)', () => {
  let state = markRefused(startSending(twoPending()), 'a', 'noAccess');
  state = markSent(startSending(state), 'b');
  assert.equal(state.refused.length, 1);
  assert.equal(state.sent, 1);
});

test('nouvel envoi sans refus non lu : les envois précédents ne sont plus comptés (HL53)', () => {
  const sentBefore = markSent(startSending(twoPending()), 'a');
  assert.equal(startSending(sentBefore).sent, 0);
});

test('relecture sur le téléphone : envois en attente et refus non lus gardés d’une relance à l’autre (HL55)', () => {
  const state = markRefused(twoPending(), 'a', 'refused');
  assert.deepEqual(readPendingSends(JSON.stringify(state)), state);
});

// Fichier tel que l'écrit la version 1.6.0 (créations en attente seulement), saisies dans le désordre des heures.
const storedBy160 = JSON.stringify({
  owner: 'alice',
  pending: [
    { id: 'b', initiative, title: 'Action b', taskId: '4.1', savedAt: '2026-12-05T10:05:00.000Z' },
    { id: 'a', initiative, title: 'Action a', taskId: '4.1', savedAt: '2026-12-05T10:00:00.000Z' },
  ],
  refused: [{ id: 'c', title: 'Action c', initiative, reason: 'archived' }],
  sent: 2,
});

test('relecture du fichier de la version 1.6.0 : créations, ordre de saisie, refus non lus et envois effectués gardés (HL55) ; sans statut, elles partent « À faire » (HL51)', () => {
  const state = readPendingSends(storedBy160);
  assert.ok(state);
  assert.deepEqual(
    state.queue.map((p) => creationRequest(p).status),
    ['todo', 'todo'],
  );
  assert.equal(state.owner, 'alice');
  assert.equal(pendingSendCount(state), 2);
  assert.deepEqual(nextPendingSend(state), { kind: 'creation', ...creation('a', '2026-12-05T10:00:00.000Z') });
  assert.equal(nextPendingSend(markSent(state, 'a'))?.id, 'b');
  assert.deepEqual(state.refused, [{ kind: 'creation', id: 'c', title: 'Action c', initiative, reason: 'archived' }]);
  assert.equal(state.sent, 2);
  const me = { userId: 'alice', email: null, displayName: null };
  assert.deepEqual(
    pendingActions(state, [], me).map((a) => a.title),
    ['Action a', 'Action b'],
  );
  // Réenregistré dans la forme nouvelle, il se relit encore à l'identique.
  assert.deepEqual(readPendingSends(JSON.stringify(state)), state);
});

test('relecture : un fichier illisible ou incomplet ne donne rien (HL55)', () => {
  assert.equal(readPendingSends('{'), null);
  assert.equal(readPendingSends('null'), null);
  assert.equal(readPendingSends(JSON.stringify({ owner: 'alice', pending: [] })), null);
  assert.equal(readPendingSends(JSON.stringify({ owner: 'alice', queue: [], sent: 0 })), null);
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

test('dans « Mes actions » et sur sa fiche, au statut de départ choisi à la saisie (HL51)', () => {
  const state = addPendingCreation(null, 'alice', { ...creation('a', '2026-12-05T10:00:00.000Z'), status: 'in_progress' });
  assert.equal(pendingActions(state, [], me)[0]!.status, 'in_progress');
});

test('au retour du réseau, la création part avec son identifiant, son titre, sa tâche et son statut de départ (HL18, HL51)', () => {
  const pending = { kind: 'creation' as const, ...creation('a', '2026-12-05T10:00:00.000Z'), status: 'on_hold' };
  assert.deepEqual(creationRequest(pending), { id: 'a', title: 'Action a', taskId: '4.1', status: 'on_hold' });
});

test('envoyée mais encore gardée (réponse perdue) et déjà dans la copie : pas de doublon', () => {
  const a = pendingActions(twoPending(), [], me)[0]!;
  assert.deepEqual(
    pendingActions(twoPending(), [a], me).map((p) => p.id),
    ['b'],
  );
  assert.deepEqual(pendingActions(null, [], me), []);
});

test('refus de création distingués par l’API : accès retiré ou initiative supprimée, rôle lecteur, initiative archivée (HL20)', () => {
  assert.deepEqual(creationFailureOutcome({ status: 404 }), { kind: 'refused', reason: 'noAccess' });
  assert.deepEqual(creationFailureOutcome({ status: 403 }), { kind: 'refused', reason: 'noLongerAllowed' });
  assert.deepEqual(creationFailureOutcome({ status: 403, refusal: 'initiativeArchived' }), {
    kind: 'refused',
    reason: 'archived',
  });
});

test('tout autre refus de création (titre ou tâche invalide, identifiant déjà pris) : refus générique (HL20)', () => {
  assert.deepEqual(creationFailureOutcome({ status: 400 }), { kind: 'refused', reason: 'refused' });
  assert.deepEqual(creationFailureOutcome({ status: 400, refusal: 'unknownBabokElement' }), {
    kind: 'refused',
    reason: 'refused',
  });
  assert.deepEqual(creationFailureOutcome({ status: 409 }), { kind: 'refused', reason: 'refused' });
});

test('refus de modification distingués par l’API : initiative introuvable, action supprimée, rôle lecteur, archivée, autre (HL47)', () => {
  assert.deepEqual(modificationFailureOutcome({ status: 404 }), { kind: 'refused', reason: 'noAccess' });
  assert.deepEqual(modificationFailureOutcome({ status: 404, refusal: 'actionNotFound' }), {
    kind: 'refused',
    reason: 'actionDeleted',
  });
  assert.deepEqual(modificationFailureOutcome({ status: 403 }), { kind: 'refused', reason: 'noLongerAllowed' });
  assert.deepEqual(modificationFailureOutcome({ status: 403, refusal: 'initiativeArchived' }), {
    kind: 'refused',
    reason: 'archived',
  });
  assert.deepEqual(modificationFailureOutcome({ status: 400, refusal: 'inactiveStatus' }), {
    kind: 'refused',
    reason: 'refused',
  });
  for (const status of [401, 408, 429, 500, 503]) {
    assert.deepEqual(modificationFailureOutcome({ status }), { kind: 'keep' }, String(status));
  }
  assert.deepEqual(modificationFailureOutcome('noResponse'), { kind: 'keep' });
});

test('connexion expirée, serveur en panne ou pas de réponse : pas un refus, la création reste en attente (HL18)', () => {
  for (const status of [401, 408, 429, 500, 502, 503]) {
    assert.deepEqual(creationFailureOutcome({ status }), { kind: 'keep' }, String(status));
  }
  assert.deepEqual(creationFailureOutcome('noResponse'), { kind: 'keep' });
});
