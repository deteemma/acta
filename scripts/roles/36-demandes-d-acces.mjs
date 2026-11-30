import { assert, check, call, asUserInDb, login, alice, admin, code, env, pg } from './commun.mjs';
import { initiativeId } from './01-initiatives.mjs';

// Demande d'accès à la première connexion Google ou Microsoft (ADR-0026,
// connexion-externe ticket 01). Les comptes sont créés dans Keycloak comme le
// fait une première connexion par un fournisseur (lien au fournisseur,
// identifiant = courriel), avec un mot de passe pour obtenir un jeton ici. Ils
// sont supprimés en fin de section, avec leurs demandes.
console.log('\nDemandes d’accès — première connexion Google ou Microsoft');

const RUN = Date.now().toString(36);
const KEYCLOAK = env.OIDC_JWKS_URL.replace(/\/realms\/([^/]+)\/protocol\/openid-connect\/certs$/, '');
const REALM = /\/realms\/([^/]+)\//.exec(env.OIDC_JWKS_URL)[1];
let adminToken;
async function keycloak(method, path, body) {
  if (!adminToken) {
    const response = await fetch(`${KEYCLOAK}/realms/${REALM}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: 'api-admin', client_secret: env.KEYCLOAK_ADMIN_CLIENT_SECRET }),
    });
    assert.equal(response.status, 200, 'jeton du compte technique api-admin');
    adminToken = (await response.json()).access_token;
  }
  const response = await fetch(`${KEYCLOAK}/admin/realms/${REALM}${path}`, {
    method,
    headers: { Authorization: `Bearer ${adminToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : undefined };
}

const created = [];
async function providerAccount(provider, prefix) {
  const email = `${prefix}-${RUN}@${provider}.test`;
  const r = await keycloak('POST', '/users', { username: email, email, emailVerified: true, firstName: 'Nom', lastName: provider, enabled: true });
  assert.equal(r.status, 201, JSON.stringify(r.body));
  const { id } = (await keycloak('GET', `/users?username=${encodeURIComponent(email)}&exact=true`)).body[0];
  created.push(id);
  const link = await keycloak('POST', `/users/${id}/federated-identity/${provider}`, { identityProvider: provider, userId: `${provider}-${prefix}-${RUN}`, userName: email });
  assert.equal(link.status, 204, `lien ${provider} : ${JSON.stringify(link.body)}`);
  await keycloak('PUT', `/users/${id}/reset-password`, { type: 'password', value: 'Test1234!', temporary: false });
  return { ...(await login(email)), id, email };
}
const requestOf = async (id) =>
  (await asUserInDb(admin.sub, `SELECT email, display_name, provider, status, created_at FROM access_request WHERE account_id = $1`, [id], { admin: true })).rows[0];
const isUser = async (id) => (await asUserInDb(id, `SELECT 1 FROM app_user WHERE id = $1`, [id])).rowCount === 1;

const applicant = {};
await check('premier passage d’un compte Google : Demande d’accès en attente (courriel, nom, fournisseur, date), aucun Utilisateur', async () => {
  Object.assign(applicant, await providerAccount('google', 'candidat'));
  const before = Date.now();
  const r = await call(applicant, 'GET', '/admission');
  assert.equal(r.status, 200);
  assert.deepEqual(r.body, { status: 'pending', email: applicant.email });
  const request = await requestOf(applicant.id);
  assert.equal(request?.email, applicant.email);
  assert.equal(request.display_name, 'Nom google');
  assert.equal(request.provider, 'google');
  assert.equal(request.status, 'pending');
  assert.ok(Math.abs(request.created_at.getTime() - before) < 60_000);
  assert.equal(await isUser(applicant.id), false);
});
const msApplicant = {};
await check('premier passage d’un compte Microsoft : Demande d’accès du fournisseur « microsoft »', async () => {
  Object.assign(msApplicant, await providerAccount('microsoft', 'candidat-ms'));
  assert.equal((await call(msApplicant, 'GET', '/admission')).body.status, 'pending');
  assert.equal((await requestOf(msApplicant.id))?.provider, 'microsoft');
});
await check('la personne en attente : toute autre route lui répond 403, et elle ne devient pas Utilisateur', async () => {
  const attempts = [
    ['GET', '/me'],
    ['PATCH', '/me', { locale: 'en' }],
    ['GET', '/initiatives'],
    ['POST', '/initiatives', { code: `PIR${RUN.slice(-4).toUpperCase()}`, name: 'Pirate' }],
    ['GET', `/initiatives/${initiativeId}`],
    ['GET', '/babok'],
    ['GET', '/actions/mine'],
    ['GET', '/admin/accounts'],
  ];
  for (const [method, path, body] of attempts) {
    assert.equal((await call(applicant, method, path, body)).status, 403, `${method} ${path}`);
  }
  Object.assign(applicant, await login(applicant.email));
  assert.equal((await call(applicant, 'GET', '/initiatives')).status, 403, 'nouveau jeton : toujours en attente');
  assert.equal(await isUser(applicant.id), false);
  assert.equal((await asUserInDb(admin.sub, `SELECT 1 FROM access_request WHERE account_id = $1`, [applicant.id], { admin: true })).rowCount, 1);
});
await check('un Utilisateur lit son admission : « admitted »', async () => {
  assert.deepEqual((await call(alice, 'GET', '/admission')).body, { status: 'admitted' });
});
await check('la personne en attente n’apparaît pas dans l’onglet « Comptes », et ne s’y modifie pas : 404', async () => {
  assert.ok(!(await call(admin, 'GET', '/admin/accounts')).body.some((a) => a.id === applicant.id));
  assert.equal((await call(admin, 'PATCH', `/admin/accounts/${applicant.id}`, { isAdmin: true })).status, 404);
  assert.equal((await call(admin, 'PATCH', `/admin/accounts/${applicant.id}`, { enabled: false })).status, 404);
});
await check('création d’un compte avec le courriel d’une demande, casse ignorée : 409 emailReserved, rien n’est créé', async () => {
  const username = `reserve-${RUN}`;
  const r = await call(admin, 'POST', '/admin/accounts', {
    username, email: applicant.email.toUpperCase(), firstName: 'Ré', lastName: 'Servé', temporaryPassword: 'Temp1234!',
  });
  assert.equal(r.status, 409);
  assert.equal(r.body.refusal, 'emailReserved');
  assert.equal((await keycloak('GET', `/users?username=${username}&exact=true`)).body.length, 0);
});
await check('inviter le courriel d’une demande dans une initiative : même refus qu’un courriel inconnu', async () => {
  const own = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}DA`, name: 'Demandes d’accès' });
  assert.equal(own.status, 201);
  try {
    const members = `/initiatives/${own.body.id}/members`;
    const unknown = await call(alice, 'POST', members, { email: `inconnu-${RUN}@exemple.test`, role: 'reader' });
    const r = await call(alice, 'POST', members, { email: applicant.email, role: 'reader' });
    assert.equal(unknown.body.refusal, 'userNotFound');
    assert.deepEqual(r, unknown);
  } finally {
    assert.equal((await call(alice, 'DELETE', `/initiatives/${own.body.id}`)).status, 204);
  }
});
await check('RLS : la personne en attente ne voit que sa demande ; alice n’en voit aucune ; l’administrateur les voit', async () => {
  assert.deepEqual((await asUserInDb(applicant.id, `SELECT account_id FROM access_request`)).rows.map((r) => r.account_id), [applicant.id]);
  assert.equal((await asUserInDb(alice.sub, `SELECT 1 FROM access_request`)).rowCount, 0);
  assert.ok((await asUserInDb(admin.sub, `SELECT 1 FROM access_request WHERE account_id = $1`, [applicant.id], { admin: true })).rowCount === 1);
});
await check('RLS : nul ne crée la demande d’un autre, ni un Utilisateur la sienne ; la personne en attente ne devient pas Utilisateur d’elle-même', async () => {
  await assert.rejects(
    asUserInDb(alice.sub, `INSERT INTO access_request (account_id, email, provider) VALUES ($1, $2, 'google')`, [alice.sub, `alice-${RUN}@google.test`]),
    /row-level security/,
  );
  await assert.rejects(
    asUserInDb(admin.sub, `INSERT INTO access_request (account_id, email, provider) VALUES ($1, $2, 'google')`, [`autre-${RUN}`, `autre-${RUN}@google.test`], { admin: true }),
    /row-level security/,
  );
  await assert.rejects(
    asUserInDb(applicant.id, `INSERT INTO app_user (id, email) VALUES ($1, $2)`, [applicant.id, applicant.email]),
    /row-level security/,
  );
  assert.equal((await asUserInDb(applicant.id, `DELETE FROM access_request WHERE account_id = $1`, [applicant.id])).rowCount, 0);
  assert.equal((await asUserInDb(applicant.id, `UPDATE access_request SET status = 'pending' WHERE account_id = $1`, [applicant.id])).rowCount, 0);
});
await check('un compte créé par l’administrateur entre normalement à sa première connexion, sans Demande d’accès', async () => {
  const username = `cree-${RUN}`;
  const r = await call(admin, 'POST', '/admin/accounts', {
    username, email: `${username}@exemple.test`, firstName: 'Créé', lastName: 'Admin', temporaryPassword: 'Temp1234!',
  });
  assert.equal(r.status, 201);
  created.push(r.body.id);
  await keycloak('PUT', `/users/${r.body.id}/reset-password`, { type: 'password', value: 'Test1234!', temporary: false });
  const user = await login(username);
  assert.deepEqual((await call(user, 'GET', '/admission')).body, { status: 'admitted' });
  assert.equal((await call(user, 'GET', '/initiatives')).status, 200);
  assert.equal(await requestOf(r.body.id), undefined);
});
await check('un Utilisateur déjà né de Google avant la mise en service entre normalement, sans Demande d’accès', async () => {
  const veteran = await providerAccount('google', 'ancien');
  // Sa ligne Utilisateur existait avant l'ADR-0026.
  await asUserInDbCommitted(veteran.id, `INSERT INTO app_user (id, email) VALUES ($1, $2)`, [veteran.id, veteran.email]);
  assert.deepEqual((await call(veteran, 'GET', '/admission')).body, { status: 'admitted' });
  assert.equal((await call(veteran, 'GET', '/initiatives')).status, 200);
  assert.equal(await requestOf(veteran.id), undefined);
});
await check('compte supprimé de Keycloak, jeton encore valide : 401, aucune demande', async () => {
  const ghost = await providerAccount('google', 'fantome');
  assert.equal((await keycloak('DELETE', `/users/${ghost.id}`)).status, 204);
  assert.equal((await call(ghost, 'GET', '/admission')).status, 401);
  assert.equal(await requestOf(ghost.id), undefined);
});

// Décision de l'administrateur (connexion-externe ticket 02).
console.log('\nDemandes d’accès — décision de l’administrateur');
const requests = '/admin/access-requests';
const decide = (user, person, decision) =>
  decision === 'delete'
    ? call(user, 'DELETE', `${requests}/${person.id}`)
    : call(user, 'POST', `${requests}/${person.id}/${decision}`);
const listed = async () => (await call(admin, 'GET', requests)).body;

await check('alice (non administratrice) ne voit ni ne décide les demandes : 403', async () => {
  assert.equal((await call(alice, 'GET', requests)).status, 403);
  for (const decision of ['accept', 'refuse', 'delete']) {
    assert.equal((await decide(alice, applicant, decision)).status, 403, decision);
  }
  assert.equal((await requestOf(applicant.id))?.status, 'pending');
});
await check('la personne en attente ne décide pas de sa propre demande : 403', async () => {
  assert.equal((await decide(applicant, applicant, 'accept')).status, 403);
});
await check('admin liste les demandes en attente : courriel, nom, fournisseur, date ; plus anciennes d’abord', async () => {
  const { pending, refused } = await listed();
  const mine = pending.filter((r) => [applicant.id, msApplicant.id].includes(r.accountId));
  assert.deepEqual(mine.map((r) => r.accountId), [applicant.id, msApplicant.id]);
  assert.equal(mine[0].email, applicant.email);
  assert.equal(mine[0].displayName, 'Nom google');
  assert.equal(mine[0].provider, 'google');
  assert.equal(mine[1].provider, 'microsoft');
  assert.equal(mine[0].decidedAt, null);
  assert.ok(!refused.some((r) => r.accountId === applicant.id));
});
await check('demande inconnue : 404', async () => {
  assert.equal((await decide(admin, { id: `inconnue-${RUN}` }, 'accept')).status, 404);
});
await check('une demande en attente ne se supprime pas : 409 requestNotRefused', async () => {
  const r = await decide(admin, msApplicant, 'delete');
  assert.equal(r.status, 409);
  assert.equal(r.body.refusal, 'requestNotRefused');
  assert.equal((await keycloak('GET', `/users/${msApplicant.id}`)).status, 200);
});
await check('admin refuse : la demande reste, refusée, avec son auteur et sa date ; la personne voit « refused »', async () => {
  assert.equal((await decide(admin, applicant, 'refuse')).status, 204);
  const { refused } = await listed();
  const request = refused.find((r) => r.accountId === applicant.id);
  assert.equal(request?.status, 'refused');
  assert.ok(request.decidedByName);
  assert.ok(Math.abs(Date.parse(request.decidedAt) - Date.now()) < 60_000);
  assert.deepEqual((await call(applicant, 'GET', '/admission')).body, { status: 'refused', email: applicant.email });
  assert.equal((await call(applicant, 'GET', '/initiatives')).status, 403);
});
await check('une demande refusée ne se refuse plus : 409 requestNotPending', async () => {
  const r = await decide(admin, applicant, 'refuse');
  assert.equal(r.status, 409);
  assert.equal(r.body.refusal, 'requestNotPending');
});
await check('administrateur au rôle retiré, avec son ancien jeton : 403, la demande reste', async () => {
  const bruno = await login('bruno');
  const brunoId = bruno.sub;
  assert.equal((await call(admin, 'PATCH', `/admin/accounts/${brunoId}`, { isAdmin: true })).status, 200);
  const staleBruno = await login('bruno');
  assert.equal((await call(admin, 'PATCH', `/admin/accounts/${brunoId}`, { isAdmin: false })).status, 200);
  const r = await decide(staleBruno, msApplicant, 'accept');
  assert.equal(r.status, 403);
  assert.equal((await requestOf(msApplicant.id))?.status, 'pending');
});
await check('RLS : hors des routes d’administration, les fonctions de décision sont refusées, même à admin', async () => {
  for (const fn of ['admin_accept_access_request', 'admin_refuse_access_request', 'admin_delete_access_request']) {
    await assert.rejects(asUserInDb(admin.sub, `SELECT ${fn}($1)`, [msApplicant.id]), /administrateur/, fn);
  }
  await assert.rejects(asUserInDb(admin.sub, `SELECT * FROM admin_accepted_users()`), /administrateur/);
  assert.equal(
    (await asUserInDb(admin.sub, `UPDATE access_request SET status = 'refused' WHERE account_id = $1`, [msApplicant.id], { admin: true })).rowCount,
    0,
  );
});
await check('admin accepte une demande refusée : la personne devient Utilisateur, entre aussitôt, sans initiative ni rôle', async () => {
  assert.equal((await decide(admin, applicant, 'accept')).status, 204);
  assert.equal(await requestOf(applicant.id), undefined);
  assert.equal(await isUser(applicant.id), true);
  assert.deepEqual((await call(applicant, 'GET', '/admission')).body, { status: 'admitted' });
  const initiatives = await call(applicant, 'GET', '/initiatives');
  assert.equal(initiatives.status, 200);
  assert.deepEqual(initiatives.body, []);
  assert.equal((await call(applicant, 'GET', '/me')).body.isAdmin, false);
});
await check('le compte accepté apparaît dans « Comptes » : mention « google », « admis le … par … »', async () => {
  const account = (await call(admin, 'GET', '/admin/accounts')).body.find((a) => a.id === applicant.id);
  assert.equal(account?.provider, 'google');
  assert.ok(account.acceptedByName);
  assert.ok(Math.abs(Date.parse(account.acceptedAt) - Date.now()) < 60_000);
  const plain = (await call(admin, 'GET', '/admin/accounts')).body.find((a) => a.id === alice.sub);
  assert.equal(plain.provider, null);
  assert.equal(plain.acceptedAt, null);
});
await check('l’Utilisateur accepté peut aussitôt être invité dans une initiative', async () => {
  const own = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}DB`, name: 'Accepté invité' });
  assert.equal(own.status, 201);
  try {
    const r = await call(alice, 'POST', `/initiatives/${own.body.id}/members`, { email: applicant.email, role: 'reader' });
    assert.equal(r.status, 204, JSON.stringify(r.body));
    const members = (await call(alice, 'GET', `/initiatives/${own.body.id}/members`)).body;
    assert.ok(members.some((m) => m.userId === applicant.id));
  } finally {
    assert.equal((await call(alice, 'DELETE', `/initiatives/${own.body.id}`)).status, 204);
  }
});
await check('admin accepte une demande Microsoft en attente : 204', async () => {
  assert.equal((await decide(admin, msApplicant, 'accept')).status, 204);
  assert.deepEqual((await call(msApplicant, 'GET', '/admission')).body, { status: 'admitted' });
});
await check('admin supprime une demande refusée : la demande et le compte Keycloak disparaissent, le courriel est libéré', async () => {
  const gone = await providerAccount('google', 'supprime');
  assert.equal((await call(gone, 'GET', '/admission')).body.status, 'pending');
  assert.equal((await decide(admin, gone, 'refuse')).status, 204);
  assert.equal((await decide(admin, gone, 'delete')).status, 204);
  assert.equal(await requestOf(gone.id), undefined);
  assert.equal((await keycloak('GET', `/users/${gone.id}`)).status, 404);
  assert.equal((await keycloak('GET', `/users?email=${encodeURIComponent(gone.email)}&exact=true`)).body.length, 0);
  assert.equal((await call(gone, 'GET', '/admission')).status, 401);
});

/** Insertion validée (hors du ROLLBACK de asUserInDb), soumise à la RLS. */
async function asUserInDbCommitted(sub, query, params) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.user_id', $1, true)`, [sub]);
    await client.query(query, params);
    await client.query('COMMIT');
  } finally {
    await client.end();
  }
}

// Nettoyage : comptes Keycloak, puis demandes et lignes Utilisateur (compte
// propriétaire de la base : aucune politique ne permet encore de les supprimer).
await check('nettoyage des comptes et des demandes de cette section', async () => {
  for (const id of created) {
    const r = await keycloak('DELETE', `/users/${id}`);
    assert.ok([204, 404].includes(r.status), `suppression ${id} : ${r.status}`);
  }
  const owner = new pg.Client({ connectionString: env.MIGRATIONS_DATABASE_URL });
  await owner.connect();
  try {
    await owner.query(`DELETE FROM access_request WHERE account_id = ANY($1)`, [created]);
    await owner.query(`DELETE FROM app_user WHERE id = ANY($1)`, [created]);
  } finally {
    await owner.end();
  }
});
