// Avis d'orientation (carte « assistant qui oriente le BA », ticket 14 ;
// spécification AO4, AO11, AO16, AO57, AO58). alice propriétaire, bruno
// contributeur, chloé lectrice ; admin non membre. Aucun avis n'est demandé à
// Ollama : celui du test est écrit par le compte propriétaire de la base.
import { admin, alice, assert, bruno, call, check, chloe, code, env, inOwnerTransaction, pg } from './commun.mjs';

console.log('\nAvis d’orientation — barrière 1 : API (guards NestJS)');
export let aoInitiativeId;
export let aoOtherInitiativeId;
const path = () => `/initiatives/${aoInitiativeId}/orientation-advice`;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;

const insertAdvice = `INSERT INTO orientation_advice
    (initiative_id, read_at, locale, guide_version, situation, theme, theme_reason, to_do, proposals, read_elements)
  VALUES ($1, now(), 'fr', 'test', 'Situation', 2, 'Raison', '[]', '[]', '[]')`;

await check('alice crée l’initiative, une action confiée à bruno, et une autre initiative où elle est seule', async () => {
  const create = async (suffix, name) => {
    const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}${suffix}`, name });
    assert.equal(r.status, 201);
    return r.body.id;
  };
  aoInitiativeId = await create('AO', 'Orientation');
  aoOtherInitiativeId = await create('AP', 'Autre');
  assert.equal((await call(alice, 'POST', `/initiatives/${aoInitiativeId}/members`, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', `/initiatives/${aoInitiativeId}/members`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
  for (const id of [aoInitiativeId, aoOtherInitiativeId]) {
    const r = await call(alice, 'POST', `/initiatives/${id}/actions`, { title: 'Atelier de cadrage', taskId: '4.1' });
    assert.equal(r.status, 201);
  }
});

if (offered) {
  await check('sans avis réussi, la réponse est vide pour un membre (AO20)', async () => {
    const r = await call(chloe, 'GET', path());
    assert.deepEqual([r.status, r.body], [200, { advice: null }]);
  });
}
await inOwnerTransaction([insertAdvice, [aoInitiativeId]]);
if (offered) {
  await check('propriétaire, contributeur et lectrice lisent le même avis (AO16, AO57)', async () => {
    const read = async (user) => {
      const r = await call(user, 'GET', path());
      assert.equal(r.status, 200);
      return r.body.advice;
    };
    const advice = await read(chloe);
    assert.equal(advice.situation, 'Situation');
    assert.equal(advice.theme, 2);
    assert.equal('readElements' in advice, false);
    // Les empreintes du test sont vides : tout ce que contient l'initiative est nouveau (AO19).
    assert.deepEqual([advice.changed, advice.renewable], [true, true]);
    assert.deepEqual(await read(alice), advice);
    assert.deepEqual(await read(bruno), advice);
  });
  await check('admin (non-membre) ne lit pas l’avis : 404 (AO16)', async () => {
    assert.equal((await call(admin, 'GET', path())).status, 404);
  });
  await check('initiative archivée : avis lisible, sans nouvel avis annoncé (AO16, AO19)', async () => {
    assert.equal((await call(alice, 'PUT', `/initiatives/${aoInitiativeId}/archive`)).status, 200);
    const r = await call(chloe, 'GET', path());
    assert.deepEqual([r.status, r.body.advice.renewable], [200, false]);
    assert.equal((await call(alice, 'DELETE', `/initiatives/${aoInitiativeId}/archive`)).status, 200);
  });
} else {
  await check('sans assistant ou sans adresse d’Ollama, la route n’existe pas (AO4)', async () => {
    assert.equal((await call(alice, 'GET', path())).status, 404);
  });
}

console.log('\nAvis d’orientation — barrière 2 : base (RLS PostgreSQL)');

/**
 * Une transaction annulée ; `as({ user, isAdmin, worker, reads }, query, params)` joue la
 * requête comme un utilisateur, l'administrateur, le traitement de fond ou le
 * lecteur sans auteur de l'initiative `reads`.
 */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async ({ user, isAdmin = false, worker = false, reads = '' }, query, params = []) => {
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
const advice = 'SELECT situation FROM orientation_advice WHERE initiative_id = $1';

await check('avis lu par les trois membres, jamais par l’administrateur non membre (AO16)', () =>
  inTransaction(async (as) => {
    for (const user of [alice, bruno, chloe]) assert.equal((await as({ user }, advice, [aoInitiativeId])).rowCount, 1);
    assert.equal((await as({ user: admin, isAdmin: true }, advice, [aoInitiativeId])).rowCount, 0);
  }),
);
await check('seul le traitement de fond écrit un avis ; personne ne l’efface, lui compris (AO16)', () =>
  inTransaction(async (as) => {
    const update = `UPDATE orientation_advice SET situation = 'x' WHERE initiative_id = $1`;
    for (const who of [{ user: alice }, { user: admin, isAdmin: true }, { reads: aoInitiativeId }]) {
      assert.equal((await as(who, update, [aoInitiativeId])).rowCount, 0);
      await assert.rejects(as(who, insertAdvice, [aoOtherInitiativeId]), /row-level security/);
    }
    assert.equal((await as({ worker: true }, update, [aoInitiativeId])).rowCount, 1);
    for (const who of [{ user: alice }, { user: admin, isAdmin: true }, { worker: true }]) {
      assert.equal((await as(who, 'DELETE FROM orientation_advice WHERE initiative_id = $1', [aoInitiativeId])).rowCount, 0);
    }
  }),
);
await check('file et passages de nuit : pour le traitement de fond seul (AO7)', () =>
  inTransaction(async (as) => {
    const night = `INSERT INTO orientation_night (night) VALUES ('2000-01-01')`;
    const job = `INSERT INTO orientation_job (initiative_id, night, attempts, retry_delay_minutes) VALUES ($1, '2000-01-01', 1, 30)`;
    await assert.rejects(as({ user: alice }, night), /row-level security/);
    await as({ worker: true }, night);
    await assert.rejects(as({ user: alice }, job, [aoInitiativeId]), /row-level security/);
    await as({ worker: true }, job, [aoInitiativeId]);
    await assert.rejects(as({ worker: true }, job, [aoInitiativeId]), /orientation_job_one/, 'un avis par nuit et par initiative');
    for (const who of [{ user: alice }, { user: admin, isAdmin: true }]) {
      assert.equal((await as(who, 'SELECT 1 FROM orientation_job')).rowCount, 0);
      assert.equal((await as(who, 'SELECT 1 FROM orientation_night')).rowCount, 0);
      assert.equal((await as(who, 'SELECT * FROM orientation_initiatives()')).rowCount, 0);
    }
  }),
);
await check('passage de nuit : une initiative archivée n’est pas examinée (AO7)', () =>
  inTransaction(async (as) => {
    const listed = async () => (await as({ worker: true }, 'SELECT id FROM orientation_initiatives() AS id WHERE id = $1', [aoInitiativeId])).rowCount;
    assert.equal(await listed(), 1);
    await as({ user: alice }, 'UPDATE initiative SET archived_at = now() WHERE id = $1', [aoInitiativeId]);
    assert.equal(await listed(), 0);
  }),
);
await check('lecture pour l’avis : cette seule initiative, comme un lecteur, sans rien écrire (AO11)', () =>
  inTransaction(async (as) => {
    const reads = { reads: aoInitiativeId };
    assert.deepEqual((await as(reads, 'SELECT id FROM initiative')).rows, [{ id: aoInitiativeId }]);
    assert.equal((await as(reads, 'SELECT 1 FROM ticket WHERE initiative_id = $1', [aoInitiativeId])).rowCount, 1);
    assert.equal((await as(reads, 'SELECT 1 FROM ticket WHERE initiative_id <> $1', [aoInitiativeId])).rowCount, 0);
    const people = (await as(reads, 'SELECT id FROM app_user')).rows.map((r) => r.id).sort();
    assert.deepEqual(people, [alice.sub, bruno.sub, chloe.sub].sort());
    assert.notEqual((await as(reads, 'SELECT 1 FROM babok_task')).rowCount, 0);
    assert.equal((await as(reads, `UPDATE initiative SET name = 'x'`)).rowCount, 0);
    assert.equal((await as(reads, 'DELETE FROM ticket')).rowCount, 0);
  }),
);
await check('aucune demande à l’assistant n’entre dans les données de l’avis (AO11, AO58)', () =>
  inTransaction(async (as) => {
    await as(
      { user: chloe },
      `INSERT INTO assistant_request (id, initiative_id, usage, mode, locale) VALUES (gen_random_uuid(), $1, 'status_review', 'quick', 'fr')`,
      [aoInitiativeId],
    );
    assert.equal((await as({ user: chloe }, 'SELECT 1 FROM assistant_request WHERE initiative_id = $1', [aoInitiativeId])).rowCount, 1);
    assert.equal((await as({ reads: aoInitiativeId }, 'SELECT 1 FROM assistant_request')).rowCount, 0);
  }),
);
await check('la lecture pour l’avis ne donne rien à un utilisateur (AO11)', () =>
  inTransaction(async (as) => {
    const r = await as({ user: admin, reads: aoInitiativeId }, 'SELECT id FROM initiative WHERE id = $1', [aoInitiativeId]);
    assert.equal(r.rowCount, 0);
  }),
);
