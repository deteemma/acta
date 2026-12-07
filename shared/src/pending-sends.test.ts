import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  acknowledgeRefusals,
  actionsWithPendingSends,
  addPendingCreation,
  correctPendingCreation,
  creationFailureOutcome,
  creationRequest,
  nextPendingSend,
  pendingActions,
  pendingSendCount,
  readPendingSends,
  markRefused,
  markSent,
  modificationFailureOutcome,
  updateRequest,
  recordUpdate,
  type ModificationRefusalReason,
  type PendingSends,
  sendFailureOutcome,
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
/** Le premier envoi de la file est reçu par le serveur. */
const sentFirst = (state: PendingSends) => markSent(state, nextPendingSend(state)!);
/** Le premier envoi de la file est refusé. */
const refusedFirst = (state: PendingSends, reason: ModificationRefusalReason) =>
  markRefused(state, nextPendingSend(state)!, reason);

test('envois partis dans l’ordre de saisie, le premier saisi d’abord (HL46)', () => {
  let state = addPendingCreation(null, 'alice', creation('a', '2026-12-05T10:00:00.000Z'));
  state = addPendingCreation(state, 'alice', creation('b', '2026-12-05T10:05:00.000Z'));
  assert.equal(pendingSendCount(state), 2);
  assert.deepEqual(nextPendingSend(state), { kind: 'creation', ...creation('a', '2026-12-05T10:00:00.000Z') });
  assert.equal(nextPendingSend(sentFirst(state))?.id, 'b');
  assert.equal(nextPendingSend(sentFirst(sentFirst(state))), null);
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
  const state = sentFirst(startSending(twoPending()));
  assert.equal(pendingSendCount(state), 1);
  assert.equal(nextPendingSend(state)?.id, 'b');
  assert.equal(state.sent, 1);
  assert.deepEqual(state.refused, []);
});

test('création refusée : elle quitte le téléphone, son avis rappelle titre et initiative ; les suivants partent encore (HL20, HL46)', () => {
  let state = refusedFirst(startSending(twoPending()), 'archived');
  assert.deepEqual(state.refused, [{ kind: 'creation', id: 'a', title: 'Action a', initiative, reason: 'archived' }]);
  assert.equal(nextPendingSend(state)?.id, 'b');
  state = sentFirst(state);
  assert.equal(pendingSendCount(state), 0);
  assert.equal(state.sent, 1);
});

test('« Compris » : les refus sont lus, le compte des effectués repart de zéro (HL53)', () => {
  const state = acknowledgeRefusals(sentFirst(refusedFirst(startSending(twoPending()), 'noAccess')));
  assert.deepEqual(state.refused, []);
  assert.equal(state.sent, 0);
});

test('refus non lus : les envois suivants s’ajoutent au compte affiché avec eux (HL53)', () => {
  let state = refusedFirst(startSending(twoPending()), 'noAccess');
  state = sentFirst(startSending(state));
  assert.equal(state.refused.length, 1);
  assert.equal(state.sent, 1);
});

test('nouvel envoi sans refus non lu : les envois précédents ne sont plus comptés (HL53)', () => {
  const sentBefore = sentFirst(startSending(twoPending()));
  assert.equal(startSending(sentBefore).sent, 0);
});

test('relecture sur le téléphone : envois en attente et refus non lus gardés d’une relance à l’autre (HL55)', () => {
  const state = refusedFirst(twoPending(), 'refused');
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
    state.queue.map((p) => p.kind === 'creation' && creationRequest(p).status),
    ['todo', 'todo'],
  );
  assert.equal(state.owner, 'alice');
  assert.equal(pendingSendCount(state), 2);
  assert.deepEqual(nextPendingSend(state), { kind: 'creation', ...creation('a', '2026-12-05T10:00:00.000Z') });
  assert.equal(nextPendingSend(sentFirst(state))?.id, 'b');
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

// Action de la copie, telle que la dernière synchronisation l'a gardée.
const copied = {
  id: 'm',
  initiative: { id: 'i1', code: 'ACME', name: 'Refonte' },
  reference: 'ACT-7',
  title: 'Valider le glossaire',
  status: 'todo',
  dueDate: null,
  description: null,
};
const draftOf = (fields: Partial<{ title: string; status: string; dueDate: string | null; description: string }>) => ({
  title: copied.title,
  status: copied.status,
  dueDate: copied.dueDate,
  description: '',
  ...fields,
});

test('modification gardée : seuls les champs changés depuis la copie partent (HL42, HL48)', () => {
  const state = recordUpdate(null, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  assert.equal(pendingSendCount(state), 1);
  const next = nextPendingSend(state);
  assert.equal(next?.kind, 'update');
  assert.deepEqual(next && next.kind === 'update' && updateRequest(next), { status: 'done' });
});

test('nouvelle saisie sur la même action : elle se fond dans la modification en attente, avec la dernière valeur (HL42)', () => {
  let state = recordUpdate(null, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  state = recordUpdate(state, 'alice', copied, draftOf({ status: 'in_progress', dueDate: '2026-12-31' }), '2026-12-07T10:05:00.000Z');
  assert.equal(pendingSendCount(state), 1);
  const next = nextPendingSend(state);
  assert.deepEqual(next && next.kind === 'update' && updateRequest(next), {
    status: 'in_progress',
    dueDate: '2026-12-31',
  });
});

test('toutes les valeurs d’avant remises : la modification en attente disparaît (HL42, HL43)', () => {
  let state = recordUpdate(null, 'alice', copied, draftOf({ status: 'done', description: 'Note' }), '2026-12-07T10:00:00.000Z');
  state = recordUpdate(state, 'alice', copied, draftOf({}), '2026-12-07T10:05:00.000Z');
  assert.equal(pendingSendCount(state), 0);
  assert.equal(nextPendingSend(state), null);
});

test('file mixte : créations et modifications partent dans l’ordre de saisie ; une modification fondue garde la place de sa première saisie (HL46)', () => {
  let state = addPendingCreation(null, 'alice', creation('a', '2026-12-07T10:00:00.000Z'));
  state = recordUpdate(state, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:01:00.000Z');
  state = addPendingCreation(state, 'alice', creation('b', '2026-12-07T10:02:00.000Z'));
  state = recordUpdate(state, 'alice', copied, draftOf({ status: 'done', title: 'Glossaire validé' }), '2026-12-07T10:03:00.000Z');
  assert.equal(pendingSendCount(state), 3);
  const order: string[] = [];
  for (let next = nextPendingSend(state); next; state = sentFirst(state), next = nextPendingSend(state)) {
    order.push(`${next.kind} ${next.id}`);
  }
  assert.deepEqual(order, ['creation a', 'update m', 'creation b']);
  assert.equal(state.sent, 3);
});

test('modification envoyée : elle quitte la file ; une saisie fondue pendant l’envoi reste en attente, seule (HL45, HL46)', () => {
  let state = recordUpdate(null, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  const sending = nextPendingSend(state)!;
  assert.equal(pendingSendCount(markSent(state, sending)), 0);
  // Pendant l'envoi, une nouvelle saisie change le titre.
  state = recordUpdate(state, 'alice', copied, draftOf({ status: 'done', title: 'Glossaire validé' }), '2026-12-07T10:01:00.000Z');
  state = markSent(state, sending);
  const rest = nextPendingSend(state);
  assert.deepEqual(rest && rest.kind === 'update' && updateRequest(rest), { title: 'Glossaire validé' });
  // Comptée une fois parmi les envois effectués, quand le reste part (HL53).
  assert.equal(state.sent, 0);
  assert.equal(sentFirst(state).sent, 1);
});

test('création reçue mais encore gardée, puis modifiée : chacune part à son tour (HL18, HL46)', () => {
  let state = addPendingCreation(null, 'alice', { ...creation('m', '2026-12-07T10:00:00.000Z') });
  state = recordUpdate(state, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:01:00.000Z');
  state = sentFirst(state);
  assert.equal(nextPendingSend(state)?.kind, 'update');
});

test('modification refusée : abandonnée, son avis rappelle référence, titre et initiative ; les suivants partent encore (HL47, HL53)', () => {
  let state = recordUpdate(null, 'alice', copied, draftOf({ title: 'Glossaire validé' }), '2026-12-07T10:00:00.000Z');
  state = addPendingCreation(state, 'alice', creation('b', '2026-12-07T10:01:00.000Z'));
  state = refusedFirst(startSending(state), 'actionDeleted');
  assert.deepEqual(state.refused, [
    {
      kind: 'update',
      id: 'm',
      reference: 'ACT-7',
      title: 'Glossaire validé',
      initiative,
      reason: 'actionDeleted',
    },
  ]);
  assert.equal(nextPendingSend(state)?.id, 'b');
  state = sentFirst(state);
  assert.equal(pendingSendCount(state), 0);
  assert.equal(state.sent, 1);
});

test('suite d’un échec selon la sorte d’envoi : table des créations (HL20) ou des modifications (HL47)', () => {
  const state = addPendingCreation(
    recordUpdate(null, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z'),
    'alice',
    creation('b', '2026-12-07T10:01:00.000Z'),
  );
  const [modification, created] = state.queue;
  const deleted = { status: 404, refusal: 'actionNotFound' };
  assert.deepEqual(sendFailureOutcome(modification!, deleted), { kind: 'refused', reason: 'actionDeleted' });
  assert.deepEqual(sendFailureOutcome(created!, deleted), { kind: 'refused', reason: 'noAccess' });
  assert.deepEqual(sendFailureOutcome(modification!, { status: 503 }), { kind: 'keep' });
  assert.deepEqual(sendFailureOutcome(modification!, 'noResponse'), { kind: 'keep' });
});

test('relecture sur le téléphone : modifications en attente et leurs refus gardés d’une relance à l’autre (HL55)', () => {
  let state = recordUpdate(null, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  state = recordUpdate(state, 'alice', { ...copied, id: 'n' }, draftOf({ dueDate: '2026-12-31' }), '2026-12-07T10:01:00.000Z');
  state = refusedFirst(state, 'noLongerAllowed');
  assert.deepEqual(readPendingSends(JSON.stringify(state)), state);
});

test('« Mes actions » : valeurs en attente par-dessus la copie, référence gardée, marque de chaque sorte ; filtres et tri les suivent (HL17, HL44)', () => {
  const [base] = pendingActions(twoPending(), [], me);
  const inCopy = { ...base!, ...copied, initiative: base!.initiative, createdAt: '2026-12-01T00:00:00.000Z' };
  const other = { ...inCopy, id: 'o', reference: 'ACT-8', dueDate: '2026-12-20' };
  let state = addPendingCreation(null, 'alice', creation('a', '2026-12-07T10:00:00.000Z'));
  state = recordUpdate(
    state,
    'alice',
    inCopy,
    draftOf({ status: 'done', dueDate: '2026-12-10', title: 'Glossaire validé', description: 'Relu' }),
    '2026-12-07T10:01:00.000Z',
  );
  const { actions, marks } = actionsWithPendingSends(state, [inCopy, other], me);
  const shown = actions.find((a) => a.id === 'm')!;
  assert.equal(shown.reference, 'ACT-7');
  assert.equal(shown.title, 'Glossaire validé');
  assert.equal(shown.status, 'done');
  assert.equal(shown.dueDate, '2026-12-10');
  assert.equal(shown.description, 'Relu');
  assert.deepEqual([...marks.entries()].sort(), [
    ['a', 'creation'],
    ['m', 'update'],
  ]);
  const types = deliveredTicketTypes();
  // Passée à « Terminée » : hors des statuts par défaut ; avec, la plus proche échéance d'abord.
  assert.deepEqual(
    selectMyActions(types, actions).map((a) => a.id),
    ['o', 'a'],
  );
  assert.deepEqual(
    selectMyActions(types, actions, { statuses: ['todo', 'done'] }).map((a) => a.id),
    ['m', 'o', 'a'],
  );
});

test('« Mes actions » : la copie seule sans envoi en attente ; une modification d’une action sortie de la copie n’y figure pas (HL44, HL49)', () => {
  const [base] = pendingActions(twoPending(), [], me);
  const inCopy = { ...base!, ...copied, initiative: base!.initiative };
  assert.deepEqual(actionsWithPendingSends(null, [inCopy], me), { actions: [inCopy], marks: new Map() });
  const state = recordUpdate(null, 'alice', inCopy, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  const { actions, marks } = actionsWithPendingSends(state, [], me);
  assert.deepEqual(actions, []);
  assert.equal(marks.size, 0);
});

const otherInitiative = { id: 'i2', code: 'FAC', name: 'Facturation' };
const correctionOf = (id: string) => ({
  id,
  initiative: otherInitiative,
  title: 'Titre corrigé',
  status: 'inProgress',
  taskId: '5.2',
});

test('création corrigée : même identifiant, même place dans la file, partie avec les nouvelles valeurs (HL50)', () => {
  const before = recordUpdate(twoPending(), 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  const state = correctPendingCreation(before, correctionOf('a'))!;
  assert.deepEqual(
    state.queue.map((p) => [p.kind, p.id]),
    [
      ['creation', 'a'],
      ['creation', 'b'],
      ['update', 'm'],
    ],
  );
  assert.equal(pendingSendCount(state), 3);
  const first = nextPendingSend(state)!;
  assert.equal(first.kind, 'creation');
  if (first.kind !== 'creation') return;
  // Heure de saisie gardée : la création ne change pas de place.
  assert.equal(first.savedAt, '2026-12-05T10:00:00.000Z');
  assert.deepEqual(first.initiative, otherInitiative);
  assert.deepEqual(creationRequest(first), { id: 'a', title: 'Titre corrigé', taskId: '5.2', status: 'inProgress' });
  // L'envoi suivant reste tel qu'il a été saisi.
  assert.equal(sentFirst(state).queue[0]!.title, 'Action b');
});

test('création corrigée : « Mes actions » montre les nouvelles valeurs, toujours marquée « En attente d’envoi » (HL17, HL50)', () => {
  const state = correctPendingCreation(twoPending(), correctionOf('b'))!;
  const { actions, marks } = actionsWithPendingSends(state, [], me);
  const corrected = actions.find((a) => a.id === 'b')!;
  assert.equal(corrected.title, 'Titre corrigé');
  assert.equal(corrected.status, 'inProgress');
  assert.equal(corrected.taskId, '5.2');
  assert.equal(corrected.initiative.code, 'FAC');
  assert.equal(marks.get('b'), 'creation');
});

test('création déjà partie ou refusée avant d’être corrigée : rien n’est corrigé (HL50, décision du 07.12.2026)', () => {
  const sent = sentFirst(twoPending());
  assert.equal(correctPendingCreation(sent, correctionOf('a')), null);
  const refused = refusedFirst(twoPending(), 'archived');
  assert.equal(correctPendingCreation(refused, correctionOf('a')), null);
  assert.equal(correctPendingCreation(null, correctionOf('a')), null);
  // Une modification de la même action n'est pas une création à corriger.
  const onlyUpdate = recordUpdate(null, 'alice', copied, draftOf({ status: 'done' }), '2026-12-07T10:00:00.000Z');
  assert.equal(correctPendingCreation(onlyUpdate, correctionOf('m')), null);
});

test('connexion expirée, serveur en panne ou pas de réponse : pas un refus, la création reste en attente (HL18)', () => {
  for (const status of [401, 408, 429, 500, 502, 503]) {
    assert.deepEqual(creationFailureOutcome({ status }), { kind: 'keep' }, String(status));
  }
  assert.deepEqual(creationFailureOutcome('noResponse'), { kind: 'keep' });
});
