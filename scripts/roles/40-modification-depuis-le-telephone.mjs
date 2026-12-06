import { randomUUID } from 'node:crypto';
import { assert, check, call, alice, bruno, chloe, admin, code } from './commun.mjs';

// Modification d'une action depuis le téléphone (modification hors ligne,
// ticket 04) : refus distingués (HL47), dont « action supprimée » (404 avec le
// code actionNotFound, donné seulement à un membre), et statut de départ à la
// création (HL51). Initiatives propres à cette section, supprimées à la fin :
// A (alice propriétaire, bruno contributeur, chloé lectrice), B (bruno seul,
// alice n'en est pas membre). Le statut ajouté à l'Action est supprimé avant la
// fin, sans avoir été porté.
console.log('\nModification depuis le téléphone — API');
let aId;
let bId;
let actionId;
let bActionId;
const actions = (initiativeId) => `/initiatives/${initiativeId}/actions`;
const action = (initiativeId, id) => `${actions(initiativeId)}/${id}`;
const createInitiative = async (user, suffix) => {
  const r = await call(user, 'POST', '/initiatives', { code: `${code.slice(0, 8)}${suffix}`, name: `Modification ${suffix}` });
  assert.equal(r.status, 201);
  return r.body.id;
};
await check('alice crée A (bruno contributeur, chloé lectrice) et une action ; bruno crée B et une action', async () => {
  aId = await createInitiative(alice, 'MA');
  assert.equal((await call(alice, 'POST', `/initiatives/${aId}/members`, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', `/initiatives/${aId}/members`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
  const r = await call(alice, 'POST', actions(aId), { title: 'À modifier', taskId: '4.1' });
  assert.equal(r.status, 201);
  actionId = r.body.id;
  bId = await createInitiative(bruno, 'MB');
  const b = await call(bruno, 'POST', actions(bId), { title: 'Action de B', taskId: '4.1' });
  assert.equal(b.status, 201);
  bActionId = b.body.id;
});

await check('alice (propriétaire) et bruno (contributeur) modifient : seuls les champs fournis changent', async () => {
  let r = await call(alice, 'PATCH', action(aId, actionId), { title: 'Modifiée par alice' });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.title, r.body.status], ['Modifiée par alice', 'todo']);
  r = await call(bruno, 'PATCH', action(aId, actionId), { status: 'in_progress', dueDate: '2027-01-15' });
  assert.equal(r.status, 200);
  assert.deepEqual([r.body.title, r.body.status, r.body.dueDate], ['Modifiée par alice', 'in_progress', '2027-01-15']);
  assert.equal(r.body.updatedBy.userId, bruno.sub);
});
await check('chloé (lectrice) : 403 sans code ; l’action est inchangée', async () => {
  const r = await call(chloe, 'PATCH', action(aId, actionId), { title: 'Interdit' });
  assert.equal(r.status, 403);
  assert.equal(r.body.refusal, undefined);
  assert.equal((await call(alice, 'GET', action(aId, actionId))).body.title, 'Modifiée par alice');
});

console.log('\nAction supprimée ou initiative introuvable (HL47)');
await check('action supprimée depuis le web : bruno (membre) reçoit 404 avec le code actionNotFound', async () => {
  const r = await call(alice, 'POST', actions(aId), { title: 'Bientôt supprimée', taskId: '4.1' });
  assert.equal((await call(alice, 'DELETE', action(aId, r.body.id))).status, 204);
  const patch = await call(bruno, 'PATCH', action(aId, r.body.id), { title: 'Trop tard' });
  assert.equal(patch.status, 404);
  assert.equal(patch.body.refusal, 'actionNotFound');
});
await check('identifiant jamais attribué, ou action d’une autre initiative : même 404 avec code, rien de l’autre action révélé', async () => {
  for (const id of [randomUUID(), bActionId]) {
    const r = await call(alice, 'PATCH', action(aId, id), { title: 'Introuvable' });
    assert.equal(r.status, 404);
    assert.equal(r.body.refusal, 'actionNotFound');
    assert.ok(!JSON.stringify(r.body).includes('Action de B'));
  }
  assert.equal((await call(bruno, 'GET', action(bId, bActionId))).body.title, 'Action de B');
});
await check('admin (non-membre) : 404 sans code, que l’action existe ou non ; initiative inexistante : 404 sans code', async () => {
  for (const path of [action(aId, actionId), action(aId, randomUUID()), action(randomUUID(), randomUUID())]) {
    const r = await call(admin, 'PATCH', path, { title: 'Interdit' });
    assert.equal(r.status, 404, path);
    assert.equal(r.body.refusal, undefined, path);
  }
  const r = await call(alice, 'PATCH', action(bId, bActionId), { title: 'Interdit' });
  assert.equal(r.status, 404);
  assert.equal(r.body.refusal, undefined);
});
await check('la consultation d’une action introuvable garde son 404 sans code', async () => {
  const r = await call(alice, 'GET', action(aId, randomUUID()));
  assert.equal(r.status, 404);
  assert.equal(r.body.refusal, undefined);
});

console.log('\nStatut de départ à la création (HL51)');
let addedStatus;
await check('sans statut : l’action part « À faire », comme aujourd’hui (web, APK 1.6.0)', async () => {
  const r = await call(bruno, 'POST', actions(aId), { id: randomUUID(), title: 'Sans statut', taskId: '4.1' });
  assert.equal(r.status, 201);
  assert.equal(r.body.status, 'todo');
});
await check('statut de départ fourni (En cours, En attente) : l’action part avec ce statut', async () => {
  for (const status of ['in_progress', 'on_hold']) {
    const r = await call(bruno, 'POST', actions(aId), { id: randomUUID(), title: `Statut ${status}`, taskId: '4.1', status });
    assert.equal(r.status, 201, status);
    assert.equal(r.body.status, status);
    assert.equal((await call(bruno, 'GET', action(aId, r.body.id))).body.status, status);
    // Créée « À faire » puis changée dans la même transaction : l'historique,
    // écrit en fin de transaction, ne retient que la création.
    assert.deepEqual((await call(bruno, 'GET', `${action(aId, r.body.id)}/history`)).body, []);
  }
});
await check('statut inconnu ou d’un autre type : 400 statusNotOfType, rien n’est créé', async () => {
  for (const status of ['inconnu', 'open']) {
    const id = randomUUID();
    const r = await call(bruno, 'POST', actions(aId), { id, title: 'Refusée', taskId: '4.1', status });
    assert.deepEqual([r.status, r.body.refusal], [400, 'statusNotOfType'], status);
    assert.equal((await call(bruno, 'GET', action(aId, id))).status, 404);
  }
  assert.equal((await call(bruno, 'POST', actions(aId), { title: 'Vide', taskId: '4.1', status: '' })).status, 400);
});
await check('statut ajouté à l’Action par l’administration : accepté actif, refusé désactivé (400 inactiveStatus)', async () => {
  let r = await call(admin, 'POST', '/admin/ticket-types/action/statuses', {
    labels: { fr: `Départ ${code}`, en: `Start ${code}` },
    tone: 'neutral',
    closed: false,
  });
  assert.equal(r.status, 201);
  addedStatus = r.body.find((t) => t.code === 'action').statuses.at(-1).code;
  assert.equal((await call(admin, 'PATCH', `/admin/ticket-types/action/statuses/${addedStatus}`, { active: false })).status, 200);
  const id = randomUUID();
  r = await call(bruno, 'POST', actions(aId), { id, title: 'Désactivé', taskId: '4.1', status: addedStatus });
  assert.deepEqual([r.status, r.body.refusal], [400, 'inactiveStatus']);
  assert.equal((await call(bruno, 'GET', action(aId, id))).status, 404);
});
await check('statut ajouté supprimé (jamais porté) : 200', async () => {
  const r = await call(admin, 'DELETE', `/admin/ticket-types/action/statuses/${addedStatus}`);
  assert.equal(r.status, 200);
  assert.ok(!r.body.find((t) => t.code === 'action').statuses.some((s) => s.code === addedStatus));
});
await check('chloé (lectrice) : création avec statut refusée (403)', async () => {
  const r = await call(chloe, 'POST', actions(aId), { title: 'Interdit', taskId: '4.1', status: 'in_progress' });
  assert.equal(r.status, 403);
});

console.log('\nInitiative archivée (HL47)');
await check('A archivée : modification refusée 403 initiativeArchived, pour bruno et alice, même sur une action supprimée', async () => {
  assert.equal((await call(alice, 'PUT', `/initiatives/${aId}/archive`)).status, 200);
  for (const [u, id] of [[bruno, actionId], [alice, actionId], [bruno, randomUUID()]]) {
    const r = await call(u, 'PATCH', action(aId, id), { title: 'Archivée' });
    assert.equal(r.status, 403);
    assert.equal(r.body.refusal, 'initiativeArchived');
  }
  const r = await call(admin, 'PATCH', action(aId, actionId), { title: 'Archivée' });
  assert.deepEqual([r.status, r.body.refusal], [404, undefined]);
});

console.log('\nModification depuis le téléphone — nettoyage');
await check('alice supprime A (archivée), bruno supprime B : 204', async () => {
  assert.equal((await call(alice, 'DELETE', `/initiatives/${aId}`)).status, 204);
  assert.equal((await call(bruno, 'DELETE', `/initiatives/${bId}`)).status, 204);
});
