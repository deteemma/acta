// Réglages de la personne (thèmes ticket 10, TH20, TH32, TH39) : bulles d'aide
// et repli de « Ce qui est attendu de vous ». Chacun lit et modifie les siens,
// lecteur compris ; personne ne modifie ceux d'un autre.
import { API, assert, check, call, asUserInDb, alice, bruno, chloe } from './commun.mjs';

const settings = (body) => ({ helpTipsEnabled: body.helpTipsEnabled, expectedOfYouCollapsed: body.expectedOfYouCollapsed });

console.log('\nRéglages de la personne — barrière 1 : API');
await check('sans jeton, modifier ses réglages : 401 ; réglage mal formé ou aucun réglage : 400', async () => {
  const r = await fetch(`${API}/me`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ helpTipsEnabled: false }),
  });
  assert.equal(r.status, 401);
  assert.equal((await call(alice, 'PATCH', '/me', { helpTipsEnabled: 'non' })).status, 400);
  assert.equal((await call(alice, 'PATCH', '/me', {})).status, 400);
});
await check('chloé (lectrice) remet ses réglages à leur valeur par défaut et les lit : bulles activées, bloc déplié', async () => {
  const r = await call(chloe, 'PATCH', '/me', { helpTipsEnabled: true, expectedOfYouCollapsed: false });
  assert.equal(r.status, 200);
  assert.deepEqual(settings((await call(chloe, 'GET', '/me')).body), { helpTipsEnabled: true, expectedOfYouCollapsed: false });
});
await check('chloé désactive ses bulles d’aide, puis replie le bloc : chaque modification laisse l’autre réglage', async () => {
  const off = await call(chloe, 'PATCH', '/me', { helpTipsEnabled: false });
  assert.deepEqual(settings(off.body), { helpTipsEnabled: false, expectedOfYouCollapsed: false });
  const collapsed = await call(chloe, 'PATCH', '/me', { expectedOfYouCollapsed: true });
  assert.deepEqual(settings(collapsed.body), { helpTipsEnabled: false, expectedOfYouCollapsed: true });
  assert.deepEqual(settings((await call(chloe, 'GET', '/me')).body), { helpTipsEnabled: false, expectedOfYouCollapsed: true });
});
await check('changer de langue comme un APK existant (TH39) ne touche pas aux réglages', async () => {
  const before = (await call(chloe, 'GET', '/me')).body.locale ?? 'fr';
  const r = await call(chloe, 'PATCH', '/me', { locale: before });
  assert.equal(r.status, 200);
  assert.deepEqual(settings(r.body), { helpTipsEnabled: false, expectedOfYouCollapsed: true });
});
await check('les réglages de chloé ne changent pas ceux de bruno', async () => {
  const brunoBefore = settings((await call(bruno, 'GET', '/me')).body);
  await call(chloe, 'PATCH', '/me', { helpTipsEnabled: true, expectedOfYouCollapsed: false });
  assert.deepEqual(settings((await call(bruno, 'GET', '/me')).body), brunoBefore);
});

console.log('\nRéglages de la personne — barrière 2 : base de données (RLS, compte applicatif)');
await check('alice modifie ses propres réglages en base', async () => {
  const r = await asUserInDb(
    alice.sub,
    'UPDATE app_user SET help_tips_enabled = true, expected_of_you_collapsed = false WHERE id = $1',
    [alice.sub],
  );
  assert.equal(r.rowCount, 1);
});
await check('bruno ne peut pas modifier les réglages d’alice', async () => {
  const before = settings((await call(alice, 'GET', '/me')).body);
  const r = await asUserInDb(
    bruno.sub,
    'UPDATE app_user SET help_tips_enabled = NOT help_tips_enabled, expected_of_you_collapsed = NOT expected_of_you_collapsed WHERE id = $1',
    [alice.sub],
  );
  assert.equal(r.rowCount, 0);
  assert.deepEqual(settings((await call(alice, 'GET', '/me')).body), before);
});
