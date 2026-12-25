// Outils communs aux contrôles de permissions (scripts/tester-roles.mjs) :
// appels à l'API, requêtes en base « en tant que » un utilisateur, comptes de test.
import assert from 'node:assert/strict';
export { assert };
import { createRequire } from 'node:module';

const require = createRequire('/app/api/package.json');
export const pg = require('pg');

export const env = process.env;
export const API = `http://${env.APP_NAME}-api:3000/api`;
const TOKEN_URL = env.OIDC_JWKS_URL.replace(/\/certs$/, '/token');
export let failures = 0;
/** Libellés des contrôles en échec, récapitulés en fin de sortie par tester-roles.mjs. */
export const failedLabels = [];
export async function check(label, fn) {
  try {
    await fn();
    console.log(`  ✔ ${label}`);
  } catch (error) {
    failures++;
    failedLabels.push(label);
    console.log(`  ✘ ${label}\n      ${error.message}`);
  }
}

export async function login(username) {
  const response = await fetch(TOKEN_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'password', client_id: 'tests', username, password: 'Test1234!' }),
  });
  assert.equal(response.status, 200, `connexion de ${username} impossible`);
  const { access_token } = await response.json();
  const sub = JSON.parse(Buffer.from(access_token.split('.')[1], 'base64url').toString()).sub;
  return { token: access_token, sub };
}

export async function call(user, method, path, body) {
  const response = await fetch(`${API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${user.token}`,
      ...(body ? { 'Content-Type': 'application/json' } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : undefined };
}

/**
 * Compte propriétaire de la base : remet en l'état ce qu'une section a changé
 * par l'API (Réglages d'installation, section 38). Les requêtes `[sql, params]`
 * s'enchaînent dans une même transaction, validée.
 */
export async function inOwnerTransaction(...queries) {
  const owner = new pg.Client({ connectionString: env.MIGRATIONS_DATABASE_URL });
  await owner.connect();
  try {
    await owner.query('BEGIN');
    let result;
    for (const [query, params] of queries) result = await owner.query(query, params);
    await owner.query('COMMIT');
    return result;
  } catch (error) {
    await owner.query('ROLLBACK').catch(() => undefined);
    throw error;
  } finally {
    await owner.end();
  }
}

/** Exécute une requête en base « en tant que » l'utilisateur, avec le compte soumis à la RLS. */
export async function asUserInDb(sub, query, params, { admin = false } = {}) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('BEGIN');
    await client.query(`SELECT set_config('app.user_id', $1, true)`, [sub]);
    // Transaction d'administrateur, comme DatabaseService.asAdmin.
    if (admin) await client.query(`SELECT set_config('app.is_admin', 'true', true)`);
    const result = await client.query(query, params);
    await client.query('ROLLBACK');
    return result;
  } finally {
    await client.end();
  }
}

export const [alice, bruno, chloe, admin] = await Promise.all(['alice', 'bruno', 'chloe', 'admin'].map(login));
// Première connexion à l'application de chacun (enregistrement dans app_user).
for (const u of [bruno, chloe, admin]) await call(u, 'GET', '/initiatives');

// Code unique à chaque exécution : 2 à 10 caractères, commence par une lettre.
// Finit toujours par « 0 » : finissant par « S », `${code}C` prenait le code du suffixe « SC ».
export const code = `T${Date.now().toString(36).toUpperCase().slice(-8, -1)}0`;

/** Plusieurs requêtes dans une même transaction annulée, chacune « en tant que » son utilisateur. */
export async function inDbTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('BEGIN');
    let result;
    for (const { sub, admin: isAdmin = false, query, params } of steps) {
      await client.query(`SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true)`, [sub, String(isAdmin)]);
      result = await client.query(query, params);
    }
    return result;
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}

/**
 * Une transaction annulée ; `as(qui, requête, paramètres)` y joue chaque requête sous
 * l'identité de `qui` : { user, isAdmin, worker, reads }, un utilisateur, l'administrateur,
 * le traitement de fond ou le lecteur sans auteur de l'initiative `reads`. Une section qui
 * désigne `qui` autrement donne `identityOf`, qui le traduit (4e argument de `as` compris).
 * Une requête refusée est jouée dans un point de sauvegarde, pour continuer.
 */
export async function inRolledBackTransaction(steps, identityOf = (who) => who) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async (who, query, params = [], options = {}) => {
    const { user, isAdmin = false, worker = false, reads = '' } = identityOf(who, options);
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true),
              set_config('app.is_assistant_worker', $3, true), set_config('app.orientation_initiative_id', $4, true)`,
      [user?.sub ?? '', String(isAdmin), String(worker), reads],
    );
    await client.query('SAVEPOINT step');
    try {
      const result = await client.query(query, params);
      await client.query('RELEASE SAVEPOINT step');
      return result;
    } catch (error) {
      await client.query('ROLLBACK TO SAVEPOINT step');
      throw error;
    }
  };
  try {
    await client.query('BEGIN');
    await steps(as);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}

/**
 * Enregistre une page comme le fait l'écran : saisie basée sur son état actuel,
 * lu juste avant (modification simultanée, ticket 24).
 */
export async function savePage(user, path, body) {
  const { revisionId } = (await call(user, 'GET', path)).body;
  return call(user, 'PATCH', path, { baseRevisionId: revisionId, ...body });
}

/** API d'administration de Keycloak, avec le compte technique api-admin (jeton gardé). */
const KEYCLOAK = env.OIDC_JWKS_URL.replace(/\/realms\/([^/]+)\/protocol\/openid-connect\/certs$/, '');
const REALM = /\/realms\/([^/]+)\//.exec(env.OIDC_JWKS_URL)[1];
let keycloakToken;
export async function keycloak(method, path, body) {
  if (!keycloakToken) {
    const response = await fetch(`${KEYCLOAK}/realms/${REALM}/protocol/openid-connect/token`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({ grant_type: 'client_credentials', client_id: 'api-admin', client_secret: env.KEYCLOAK_ADMIN_CLIENT_SECRET }),
    });
    assert.equal(response.status, 200, 'jeton du compte technique api-admin');
    keycloakToken = (await response.json()).access_token;
  }
  const response = await fetch(`${KEYCLOAK}/admin/realms/${REALM}${path}`, {
    method,
    headers: { Authorization: `Bearer ${keycloakToken}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  return { status: response.status, body: text ? JSON.parse(text) : undefined };
}
