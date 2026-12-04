import { randomUUID } from 'node:crypto';
import { assert, check, call, alice, bruno, chloe, admin, code, API } from './commun.mjs';

// Création d'une action depuis le téléphone (hors-ligne mobile, ticket 12) :
// identifiant donné par le téléphone, second envoi reconnu (HL18), raisons de
// refus distinguées (HL20), dernier APK publié lisible sans connexion (HL33).
// Initiatives propres à cette section, supprimées à la fin : A (alice
// propriétaire, bruno contributeur, chloé lectrice), C (alice seule), B (bruno
// seul, alice n'en est pas membre).
console.log('\nCréation sans doublon — API');
let aId;
let bId;
let cId;
const actions = (initiativeId) => `/initiatives/${initiativeId}/actions`;
const titles = async (initiativeId) => (await call(alice, 'GET', actions(initiativeId))).body.map((a) => a.title);
const createInitiative = async (user, suffix) => {
  const r = await call(user, 'POST', '/initiatives', { code: `${code.slice(0, 8)}${suffix}`, name: `Sans doublon ${suffix}` });
  assert.equal(r.status, 201);
  return r.body.id;
};
await check('alice crée A (bruno contributeur, chloé lectrice) et C ; bruno crée B', async () => {
  aId = await createInitiative(alice, 'DA');
  assert.equal((await call(alice, 'POST', `/initiatives/${aId}/members`, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', `/initiatives/${aId}/members`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
  cId = await createInitiative(alice, 'DC');
  bId = await createInitiative(bruno, 'DB');
});

const sentId = randomUUID();
let first;
await check('alice envoie une création avec son identifiant : 201, elle est responsable et auteur (HL21)', async () => {
  const r = await call(alice, 'POST', actions(aId), { id: sentId, title: 'Créée hors ligne', taskId: '4.1' });
  assert.equal(r.status, 201);
  assert.equal(r.body.id, sentId);
  assert.equal(r.body.assignee.userId, alice.sub);
  assert.equal(r.body.createdBy.userId, alice.sub);
  assert.equal(r.body.updatedBy.userId, alice.sub);
  // Dates de réception par le serveur.
  assert.ok(Math.abs(Date.parse(r.body.createdAt) - Date.now()) < 60_000);
  first = r.body;
});
await check('second envoi de la même création par alice : l’action déjà créée, telle qu’en base, sans doublon (HL18)', async () => {
  assert.equal((await call(alice, 'PATCH', `${actions(aId)}/${sentId}`, { status: 'in_progress' })).status, 200);
  const r = await call(alice, 'POST', actions(aId), { id: sentId, title: 'Créée hors ligne (renvoi)', taskId: '4.2' });
  assert.equal(r.status, 201);
  assert.equal(r.body.id, sentId);
  assert.equal(r.body.title, 'Créée hors ligne');
  assert.equal(r.body.status, 'in_progress');
  assert.equal(r.body.createdAt, first.createdAt);
  assert.deepEqual(await titles(aId), ['Créée hors ligne']);
});
await check('bruno envoie une création avec l’identifiant de l’action d’alice : refus générique, rien de l’action révélé', async () => {
  const r = await call(bruno, 'POST', actions(aId), { id: sentId, title: 'Même identifiant', taskId: '4.1' });
  assert.equal(r.status, 409);
  assert.ok(!JSON.stringify(r.body).includes('Créée hors ligne'));
  assert.equal(r.body.refusal, undefined);
  assert.deepEqual(await titles(aId), ['Créée hors ligne']);
});
await check('alice reprend l’identifiant dans une autre de ses initiatives : refus générique', async () => {
  const r = await call(alice, 'POST', actions(cId), { id: sentId, title: 'Autre initiative', taskId: '4.1' });
  assert.equal(r.status, 409);
  assert.deepEqual(await titles(cId), []);
});
await check('identifiant pris dans une initiative dont alice n’est pas membre : même refus générique', async () => {
  const hidden = randomUUID();
  assert.equal((await call(bruno, 'POST', actions(bId), { id: hidden, title: 'Action de B', taskId: '4.1' })).status, 201);
  const r = await call(alice, 'POST', actions(aId), { id: hidden, title: 'Identifiant de B', taskId: '4.1' });
  assert.equal(r.status, 409);
  assert.ok(!JSON.stringify(r.body).includes('Action de B'));
});
await check('identifiant qui n’est pas un UUID : 400', async () => {
  assert.equal((await call(alice, 'POST', actions(aId), { id: 'abc', title: 'x', taskId: '4.1' })).status, 400);
});

console.log('\nRaisons de refus distinguées (HL20)');
await check('chloé (lectrice) : 403 sans code', async () => {
  const r = await call(chloe, 'POST', actions(aId), { id: randomUUID(), title: 'Interdit', taskId: '4.1' });
  assert.equal(r.status, 403);
  assert.equal(r.body.refusal, undefined);
});
await check('admin (non-membre) : 404, comme une initiative supprimée', async () => {
  assert.equal((await call(admin, 'POST', actions(aId), { id: randomUUID(), title: 'Interdit', taskId: '4.1' })).status, 404);
  assert.equal((await call(admin, 'POST', actions(randomUUID()), { id: randomUUID(), title: 'Interdit', taskId: '4.1' })).status, 404);
});
await check('A archivée : 403 avec le code initiativeArchived, pour bruno comme pour chloé ; admin : toujours 404', async () => {
  assert.equal((await call(alice, 'PUT', `/initiatives/${aId}/archive`)).status, 200);
  for (const u of [bruno, chloe]) {
    const r = await call(u, 'POST', actions(aId), { id: randomUUID(), title: 'Archivée', taskId: '4.1' });
    assert.equal(r.status, 403);
    assert.equal(r.body.refusal, 'initiativeArchived');
  }
  const r = await call(admin, 'POST', actions(aId), { id: randomUUID(), title: 'Archivée', taskId: '4.1' });
  assert.equal(r.status, 404);
  assert.equal(r.body.refusal, undefined);
});

console.log('\nDernier APK publié (HL33)');
await check('lisible sans connexion : un numéro X.Y.Z, ou null sans APK publié', async () => {
  const response = await fetch(`${API}/config`);
  assert.equal(response.status, 200);
  const { latestApkVersion } = await response.json();
  assert.ok(latestApkVersion === null || /^\d+\.\d+\.\d+$/.test(latestApkVersion), String(latestApkVersion));
});

console.log('\nCréation sans doublon — nettoyage');
await check('alice supprime A (archivée) et C, bruno supprime B : 204', async () => {
  assert.equal((await call(alice, 'DELETE', `/initiatives/${aId}`)).status, 204);
  assert.equal((await call(alice, 'DELETE', `/initiatives/${cId}`)).status, 204);
  assert.equal((await call(bruno, 'DELETE', `/initiatives/${bId}`)).status, 204);
});
