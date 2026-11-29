import { admin, alice, assert, bruno, call, check, chloe, code, env, pg } from './commun.mjs';

// Administration de l'assistant (carte « assistant », ticket 21 ; spécification AS25,
// AS32 à AS34, AS40). L'administrateur règle les paramètres et lit des chiffres
// globaux, jamais une demande : ni contenu, ni liste, ni par personne, ni par
// initiative (ADR-0025). Les paramètres en vigueur sont relus au début et remis
// à la fin, quoi qu'il arrive : la base locale porte les réglages de validation.
// alice propriétaire, chloé lectrice ; admin n'est pas membre.
console.log('\nAdministration de l’assistant — barrière 1 : API (guards NestJS)');
export let anInitiativeId;
const settingsPath = '/admin/assistant/settings';
const statisticsPath = '/admin/assistant/statistics';
const installed = (await call(alice, 'GET', '/config')).body?.assistant === true;
const defaults = { concurrency: 1, quickTimeoutMinutes: 20, thoroughTimeoutMinutes: 60, maxDataTokens: 16000 };

await check('alice crée une initiative et invite chloé (lectrice)', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}AN`, name: 'Administration de l’assistant' });
  assert.equal(r.status, 201);
  anInitiativeId = r.body.id;
  assert.equal((await call(alice, 'POST', `/initiatives/${anInitiativeId}/members`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
});

if (installed) {
  await check('alice, bruno, chloé (non administrateurs) : ni paramètres ni chiffres (403)', async () => {
    for (const u of [alice, bruno, chloe]) {
      assert.equal((await call(u, 'GET', settingsPath)).status, 403);
      assert.equal((await call(u, 'PUT', settingsPath, defaults)).status, 403);
      assert.equal((await call(u, 'GET', statisticsPath)).status, 403);
    }
  });
  let current = defaults;
  await check('admin lit les paramètres en vigueur, dans les bornes (AS32)', async () => {
    const r = await call(admin, 'GET', settingsPath);
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.body).sort(), Object.keys(defaults).sort());
    current = r.body;
  });
  await check('admin : hors bornes, non entier, texte, absent, ou délai approfondi sous le délai rapide : 400, inchangé (AS32)', async () => {
    const invalid = [
      { concurrency: 0 },
      { concurrency: 11 },
      { quickTimeoutMinutes: 4 },
      { quickTimeoutMinutes: 61 },
      { thoroughTimeoutMinutes: 9 },
      { thoroughTimeoutMinutes: 181 },
      { maxDataTokens: 1999 },
      { maxDataTokens: 32001 },
      { maxDataTokens: 16000.5 },
      { concurrency: '2' },
      { concurrency: null },
      { quickTimeoutMinutes: 30, thoroughTimeoutMinutes: 20 },
    ];
    for (const change of invalid) {
      assert.equal((await call(admin, 'PUT', settingsPath, { ...defaults, ...change })).status, 400, JSON.stringify(change));
    }
    assert.equal((await call(admin, 'PUT', settingsPath, { concurrency: 2 })).status, 400, 'paramètres manquants');
    assert.deepEqual((await call(admin, 'GET', settingsPath)).body, current);
  });
  try {
    await check('admin règle les bornes basses puis hautes, et deux délais égaux (AS32)', async () => {
      const low = { concurrency: 1, quickTimeoutMinutes: 5, thoroughTimeoutMinutes: 10, maxDataTokens: 2000 };
      const high = { concurrency: 10, quickTimeoutMinutes: 60, thoroughTimeoutMinutes: 180, maxDataTokens: 32000 };
      const equal = { ...defaults, quickTimeoutMinutes: 30, thoroughTimeoutMinutes: 30 };
      for (const settings of [low, high, equal]) {
        const r = await call(admin, 'PUT', settingsPath, settings);
        assert.deepEqual([r.status, r.body], [200, settings]);
        assert.deepEqual((await call(admin, 'GET', settingsPath)).body, settings);
      }
    });
  } finally {
    await check('admin remet les paramètres lus au début', async () => {
      assert.equal((await call(admin, 'PUT', settingsPath, current)).status, 200);
    });
  }
  await check('admin lit les chiffres : deux périodes et le moment, sans personne ni initiative (AS33, AS34)', async () => {
    const r = await call(admin, 'GET', statisticsPath);
    assert.equal(r.status, 200);
    assert.deepEqual(Object.keys(r.body).sort(), ['current', 'last30Days', 'sinceStart']);
    assert.deepEqual(Object.keys(r.body.sinceStart).sort(), [
      'averageProcessingSeconds',
      'averageWaitSeconds',
      'byMode',
      'byStatus',
      'byUsage',
      'failuresByReason',
      'total',
    ]);
    const text = JSON.stringify(r.body);
    for (const secret of [anInitiativeId, alice.sub, chloe.sub]) assert.ok(!text.includes(secret), secret);
  });
} else {
  await check('assistant non installé : ni paramètres ni chiffres, même pour l’administrateur (AS25)', async () => {
    assert.equal((await call(admin, 'GET', settingsPath)).status, 404);
    assert.equal((await call(admin, 'PUT', settingsPath, defaults)).status, 404);
    assert.equal((await call(admin, 'GET', statisticsPath)).status, 404);
  });
}

console.log('\nAdministration de l’assistant — barrière 2 : base (RLS PostgreSQL)');

/**
 * Une transaction annulée ; `as(user, query, params, { admin })` joue la requête
 * « en tant que » l'utilisateur ou l'administrateur. Une requête refusée est
 * jouée dans un point de sauvegarde, pour continuer.
 */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async (user, query, params = [], { admin: isAdmin = false } = {}) => {
    await client.query(`SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true)`, [
      user?.sub ?? '',
      String(isAdmin),
    ]);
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

const setSettings = 'SELECT admin_set_assistant_settings($1, $2, $3, $4)';
const statistics = 'SELECT * FROM admin_assistant_statistics(30)';

await check('seul l’administrateur règle les paramètres, par la fonction, dans les bornes (AS32, AS40)', () =>
  inTransaction(async (as) => {
    await assert.rejects(as(alice, setSettings, [2, 20, 60, 16000]), /réservé à l’administrateur/);
    const direct = await as(admin, 'UPDATE app_settings SET assistant_concurrency = 5', [], { admin: true });
    assert.equal(direct.rowCount, 0, 'aucune écriture directe');
    await assert.rejects(as(admin, setSettings, [11, 20, 60, 16000], { admin: true }), /app_settings_assistant_concurrency/);
    await assert.rejects(as(admin, setSettings, [1, 30, 20, 16000], { admin: true }), /app_settings_assistant_timeouts/);
    await assert.rejects(as(admin, setSettings, [1, 20, 60, 32001], { admin: true }), /app_settings_assistant_max_data_tokens/);
    await as(admin, setSettings, [3, 30, 30, 8000], { admin: true });
    const { rows } = await as(alice, 'SELECT assistant_concurrency, assistant_quick_timeout_minutes, assistant_thorough_timeout_minutes, assistant_max_data_tokens FROM app_settings');
    assert.deepEqual(rows[0], {
      assistant_concurrency: 3,
      assistant_quick_timeout_minutes: 30,
      assistant_thorough_timeout_minutes: 30,
      assistant_max_data_tokens: 8000,
    });
  }),
);
await check('chiffres : réservés à l’administrateur, sans auteur ni initiative (AS34, AS40)', () =>
  inTransaction(async (as) => {
    for (const u of [alice, bruno, chloe]) await assert.rejects(as(u, statistics), /réservé à l’administrateur/);
    const { fields } = await as(admin, statistics, [], { admin: true });
    assert.deepEqual(fields.map((f) => f.name).sort(), [
      'failure_reason',
      'mode',
      'processed_count',
      'processing_seconds',
      'recent',
      'request_count',
      'status',
      'usage',
      'waited_count',
      'waiting_seconds',
    ]);
  }),
);
await check('une demande compte dans les chiffres, sans être lisible par l’administrateur ; effacée, elle n’y compte plus (AS33, AS34)', () =>
  inTransaction(async (as) => {
    const total = async () =>
      (await as(admin, statistics, [], { admin: true })).rows.reduce((sum, row) => sum + row.request_count, 0);
    const before = await total();
    const { rows } = await as(
      chloe,
      `INSERT INTO assistant_request (id, initiative_id, usage, mode, locale)
       VALUES (gen_random_uuid(), $1, 'status_review', 'quick', 'fr') RETURNING id`,
      [anInitiativeId],
    );
    const id = rows[0].id;
    assert.equal(await total(), before + 1);
    const seen = await as(admin, 'SELECT id FROM assistant_request WHERE id = $1', [id], { admin: true });
    assert.equal(seen.rowCount, 0, 'l’administrateur ne lit aucune demande');
    // Annulée par l'auteur puis effacée (AS9) : sans trace, même dans les chiffres.
    await as(chloe, `UPDATE assistant_request SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [id]);
    assert.equal((await as(chloe, 'DELETE FROM assistant_request WHERE id = $1', [id])).rowCount, 1);
    assert.equal(await total(), before);
  }),
);
