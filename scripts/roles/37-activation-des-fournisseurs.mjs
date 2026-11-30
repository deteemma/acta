import { assert, check, call, asUserInDb, inDbTransaction, alice, bruno, admin, env, keycloak, pg } from './commun.mjs';

// Activation des Fournisseurs de connexion (ADR-0027, connexion-externe
// ticket 03). Le réglage vaut pour toute l'application : tout changement fait
// ici en base l'est dans une transaction annulée ; un fournisseur configuré
// (identifiants dans .env) changé par l'API est remis dans son état de départ,
// dans Keycloak et en base (choix et trace d'origine).
console.log('\nActivation des Fournisseurs de connexion — barrière 1 : API (guards NestJS)');

const PATH = '/admin/identity-providers';
const PROVIDERS = ['google', 'microsoft'];
const configured = { google: Boolean(env.GOOGLE_CLIENT_ID), microsoft: Boolean(env.MICROSOFT_CLIENT_ID) };

const instance = (alias) => `/identity-provider/instances/${alias}`;

await check('alice et bruno (non administrateurs) : réglage ni lu, ni chiffré, ni changé (403)', async () => {
  for (const u of [alice, bruno]) {
    assert.equal((await call(u, 'GET', PATH)).status, 403);
    for (const alias of PROVIDERS) {
      assert.equal((await call(u, 'GET', `${PATH}/${alias}/impact`)).status, 403);
      assert.equal((await call(u, 'PUT', `${PATH}/${alias}/enabled`)).status, 403);
      assert.equal((await call(u, 'DELETE', `${PATH}/${alias}/enabled`)).status, 403);
    }
  }
});

const initial = {};
await check('admin lit Google puis Microsoft : configuré selon .env, état effectif, dernière modification (CE21, CE22, CE24)', async () => {
  const r = await call(admin, 'GET', PATH);
  assert.equal(r.status, 200);
  assert.deepEqual(r.body.map((p) => p.alias), PROVIDERS);
  for (const p of r.body) {
    assert.equal(p.configured, configured[p.alias], p.alias);
    if (!p.configured) assert.equal(p.enabled, false, `${p.alias} non configuré : désactivé`);
    assert.equal(p.updatedAt === null, p.updatedByName === null, `${p.alias} : auteur et date ensemble`);
    initial[p.alias] = p.enabled;
  }
});

await check('l’état affiché est celui de Keycloak (réappliqué au démarrage de l’API, CE24)', async () => {
  for (const alias of PROVIDERS) {
    const r = await keycloak('GET', instance(alias));
    assert.equal(r.status, 200, alias);
    assert.equal(r.body.enabled, initial[alias], alias);
  }
});

await check('api-admin a le droit de changer un fournisseur (manage-identity-providers, CE30) : réécriture à l’identique', async () => {
  for (const alias of PROVIDERS) {
    const { body } = await keycloak('GET', instance(alias));
    assert.equal((await keycloak('PUT', instance(alias), body)).status, 204, alias);
  }
});

await check('admin, fournisseur inconnu : 404', async () => {
  assert.equal((await call(admin, 'GET', `${PATH}/github/impact`)).status, 404);
  assert.equal((await call(admin, 'PUT', `${PATH}/github/enabled`)).status, 404);
  assert.equal((await call(admin, 'DELETE', `${PATH}/github/enabled`)).status, 404);
});

for (const alias of PROVIDERS.filter((a) => !configured[a])) {
  await check(`admin, ${alias} non configuré : ni activé ni désactivé (409 providerNotConfigured), Keycloak inchangé (CE22)`, async () => {
    for (const method of ['PUT', 'DELETE']) {
      const r = await call(admin, method, `${PATH}/${alias}/enabled`);
      assert.deepEqual([r.status, r.body?.refusal], [409, 'providerNotConfigured'], method);
    }
    assert.equal((await keycloak('GET', instance(alias))).body.enabled, false);
  });
  await check(`admin, ${alias} non configuré : sa désactivation ne ferait perdre la connexion à personne`, async () => {
    const r = await call(admin, 'GET', `${PATH}/${alias}/impact`);
    assert.deepEqual([r.status, r.body], [200, { users: 0, includesYou: false }]);
  });
}

/** Compte propriétaire de la base : remet la ligne du réglage telle qu'avant la section. */
async function asOwner(query, params) {
  const owner = new pg.Client({ connectionString: env.MIGRATIONS_DATABASE_URL });
  await owner.connect();
  try {
    return await owner.query(query, params);
  } finally {
    await owner.end();
  }
}

for (const alias of PROVIDERS.filter((a) => configured[a])) {
  // Choix et trace d'avant la section (aucune ligne : le fournisseur suit .env).
  const { rows: before } = await asOwner(`SELECT * FROM identity_provider_setting WHERE alias = $1`, [alias]);
  try {
    await check(`admin désactive puis réactive ${alias} (configuré) : Keycloak suit, auteur et date gardés (CE21, CE25, CE28)`, async () => {
      const impact = await call(admin, 'GET', `${PATH}/${alias}/impact`);
      assert.equal(impact.status, 200);
      assert.equal(impact.body.includesYou, false, 'admin a un mot de passe');
      assert.equal((await call(admin, 'DELETE', `${PATH}/${alias}/enabled`)).status, 204);
      let provider = (await call(admin, 'GET', PATH)).body.find((p) => p.alias === alias);
      assert.equal(provider.enabled, false);
      assert.ok(provider.updatedByName && provider.updatedAt);
      assert.equal((await keycloak('GET', instance(alias))).body.enabled, false);
      assert.equal((await call(admin, 'PUT', `${PATH}/${alias}/enabled`)).status, 204);
      provider = (await call(admin, 'GET', PATH)).body.find((p) => p.alias === alias);
      assert.equal(provider.enabled, true);
      assert.equal((await keycloak('GET', instance(alias))).body.enabled, true);
    });
  } finally {
    // Keycloak dans son état de départ, puis la base avec sa trace d'origine.
    await call(admin, initial[alias] ? 'PUT' : 'DELETE', `${PATH}/${alias}/enabled`);
    await asOwner(`DELETE FROM identity_provider_setting WHERE alias = $1`, [alias]);
    for (const row of before) {
      await asOwner(
        `INSERT INTO identity_provider_setting (alias, enabled, updated_by, updated_by_name, updated_at) VALUES ($1, $2, $3, $4, $5)`,
        [row.alias, row.enabled, row.updated_by, row.updated_by_name, row.updated_at],
      );
    }
  }
}

console.log('\nActivation des Fournisseurs de connexion — barrière 2 : base (RLS)');

await check('base : alice (non administratrice) ne lit pas le réglage, même enregistré', async () => {
  const r = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_identity_provider('google', false)` },
    { sub: alice.sub, query: `SELECT * FROM identity_provider_setting` },
  ]);
  assert.equal(r.rowCount, 0);
});

await check('base : admin enregistre un choix en son nom, lu par lui ; seule la dernière modification reste', async () => {
  const r = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_identity_provider('microsoft', false)` },
    { sub: admin.sub, admin: true, query: `SELECT admin_set_identity_provider('microsoft', true)` },
    { sub: admin.sub, admin: true, query: `SELECT alias, enabled, updated_by FROM identity_provider_setting WHERE alias = 'microsoft'` },
  ]);
  assert.deepEqual(r.rows, [{ alias: 'microsoft', enabled: true, updated_by: admin.sub }]);
});

await check('base : alice ne change pas le réglage, ni par la fonction, ni directement', async () => {
  await assert.rejects(asUserInDb(alice.sub, `SELECT admin_set_identity_provider('google', false)`));
  await assert.rejects(
    asUserInDb(alice.sub, `INSERT INTO identity_provider_setting (alias, enabled, updated_by, updated_by_name) VALUES ('google', false, $1, 'alice')`, [alice.sub]),
  );
});

await check('base : admin non plus n’écrit pas directement le réglage (fonction seulement), et personne ne le supprime', async () => {
  await assert.rejects(
    asUserInDb(admin.sub, `INSERT INTO identity_provider_setting (alias, enabled, updated_by, updated_by_name) VALUES ('google', false, $1, 'admin')`, [admin.sub], { admin: true }),
  );
  const r = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_identity_provider('google', true)` },
    { sub: admin.sub, admin: true, query: `DELETE FROM identity_provider_setting WHERE alias = 'google'` },
  ]);
  assert.equal(r.rowCount, 0);
  const u = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_identity_provider('google', true)` },
    { sub: admin.sub, admin: true, query: `UPDATE identity_provider_setting SET enabled = false WHERE alias = 'google'` },
  ]);
  assert.equal(u.rowCount, 0);
});

await check('base : un alias autre que google ou microsoft est refusé', async () => {
  await assert.rejects(asUserInDb(admin.sub, `SELECT admin_set_identity_provider('github', true)`, [], { admin: true }));
});

await check('base : les choix à réappliquer au démarrage ne livrent que l’état, jamais l’auteur', async () => {
  const r = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_identity_provider('google', false)` },
    { sub: '', query: `SELECT * FROM identity_provider_choices() WHERE alias = 'google'` },
  ]);
  assert.deepEqual(r.fields.map((f) => f.name), ['alias', 'enabled']);
  assert.deepEqual(r.rows, [{ alias: 'google', enabled: false }]);
});
