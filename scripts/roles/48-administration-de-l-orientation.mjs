// Administration de l'avis d'orientation et des séances (carte « assistant qui
// oriente le BA », ticket 21 ; spécification AO53 à AO58 ; ADR-0034). alice
// propriétaire, bruno contributeur, chloé lectrice ; admin non membre. Les chiffres
// portent sur toute la base : chaque contrôle ne regarde que les versions de guide
// « test-21… » de cette section, ou un écart avant/après dans une transaction annulée.
// Les réglages changés par l'API sont remis en l'état, historique compris.
import { admin, alice, assert, bruno, call, check, chloe, code, env, inOwnerTransaction, pg } from './commun.mjs';

console.log('\nAdministration de l’orientation — barrière 1 : API (guards NestJS)');
export let anOrientationInitiativeId;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;
const SETTINGS = '/admin/installation-settings';
const statisticsPath = '/admin/assistant/orientation-statistics';
const nightly = ['orientationNightlyTime', 'orientationAttempts', 'orientationRetryDelayMinutes'];
/** Valeur de chaque réglage jouée par le test ; 23:59 pour ne lancer aucun passage. */
const accepted = { orientationNightlyTime: '23:59', orientationAttempts: '0', orientationRetryDelayMinutes: '180' };
const proposals = [
  { kind: 'risk', title: 'Amende', text: 'T', justification: 'J', probability: 'low', impact: 'high' },
  { kind: 'question', title: 'Quels délais ?', text: 'T', justification: 'J', stakeholderIds: [] },
  { kind: 'question', title: 'Quel budget ?', text: 'T', justification: 'J', stakeholderIds: [] },
];
const insertAdvice = `INSERT INTO orientation_advice
    (id, initiative_id, read_at, locale, guide_version, situation, theme, theme_reason, to_do, proposals, read_elements)
  VALUES ($1, $2, now(), 'fr', 'test-21', 'Situation secrète', 2, 'Raison', '[]', $3, '[]')`;

await check('alice crée l’initiative, bruno contributeur, chloé lectrice', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}OA`, name: 'Administration de l’orientation' });
  assert.equal(r.status, 201);
  anOrientationInitiativeId = r.body.id;
  const members = `/initiatives/${anOrientationInitiativeId}/members`;
  assert.equal((await call(alice, 'POST', members, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', members, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
});

await check('alice, bruno, chloé (non administrateurs) : ni réglages de nuit ni chiffres (403)', async () => {
  for (const user of [alice, bruno, chloe]) {
    assert.equal((await call(user, 'GET', statisticsPath)).status, 403);
    for (const setting of nightly) {
      assert.equal((await call(user, 'PUT', `${SETTINGS}/${setting}`, { value: accepted[setting] })).status, 403);
      assert.equal((await call(user, 'DELETE', `${SETTINGS}/${setting}`)).status, 403);
    }
  }
});

if (offered) {
  const { rows: before } = await inOwnerTransaction([`SELECT * FROM installation_setting WHERE setting = ANY($1)`, [nightly]]);
  const { rows: lastBefore } = await inOwnerTransaction([`SELECT coalesce(max(id), 0) AS id FROM installation_setting_change`]);
  const tab = async () => (await call(admin, 'GET', `${SETTINGS}/assistant`)).body;
  const read = async (setting) => (await tab()).settings.find((s) => s.setting === setting);
  try {
    await check('admin, hors bornes ou vide : refusé (400), rien n’est enregistré (AO53)', async () => {
      const refused = [
        ['orientationNightlyTime', '24:00', 'nightlyTimeOutOfBounds'],
        ['orientationNightlyTime', '2:00', 'nightlyTimeOutOfBounds'],
        ['orientationAttempts', '4', 'orientationAttemptsOutOfBounds'],
        ['orientationAttempts', '1.5', 'orientationAttemptsOutOfBounds'],
        ['orientationRetryDelayMinutes', '4', 'orientationRetryDelayOutOfBounds'],
        ['orientationRetryDelayMinutes', '181', 'orientationRetryDelayOutOfBounds'],
        ['orientationAttempts', ' ', 'empty'],
      ];
      for (const [setting, value, refusal] of refused) {
        const r = await call(admin, 'PUT', `${SETTINGS}/${setting}`, { value });
        assert.deepEqual([r.status, r.body?.refusal], [400, refusal], `${setting} ${value}`);
      }
      const { rows } = await inOwnerTransaction([`SELECT count(*)::int AS n FROM installation_setting_change WHERE id > $1`, [lastBefore[0].id]]);
      assert.equal(rows[0].n, 0);
    });
    await check('admin remplace chaque réglage puis revient au fichier : origine et historique (AO53, ADR-0029)', async () => {
      for (const setting of nightly) {
        const initial = await read(setting);
        assert.equal((await call(admin, 'PUT', `${SETTINGS}/${setting}`, { value: accepted[setting] })).status, 204);
        const replaced = await read(setting);
        assert.equal(replaced.value, accepted[setting]);
        assert.ok(replaced.replaced?.byName && replaced.replaced?.at);
        const [change] = (await tab()).history;
        assert.deepEqual([change.setting, change.oldValue, change.newValue, change.revertedToFile], [setting, initial.value, accepted[setting], false]);
        assert.equal((await call(admin, 'DELETE', `${SETTINGS}/${setting}`)).status, 204);
        assert.equal((await read(setting)).replaced, null);
        assert.equal((await tab()).history[0].revertedToFile, true);
      }
    });
    await check('à 0 tentative, l’avis n’annonce plus de nouvel avis, sans redémarrage (AO19, AO53)', async () => {
      const id = '00000000-0000-4000-8000-000000002100';
      await inOwnerTransaction([insertAdvice, [id, anOrientationInitiativeId, JSON.stringify(proposals)]]);
      const renewable = async () => (await call(chloe, 'GET', `/initiatives/${anOrientationInitiativeId}/orientation-advice`)).body.advice.renewable;
      assert.equal((await call(admin, 'PUT', `${SETTINGS}/orientationAttempts`, { value: '2' })).status, 204);
      assert.equal(await renewable(), true);
      assert.equal((await call(admin, 'PUT', `${SETTINGS}/orientationAttempts`, { value: '0' })).status, 204);
      assert.equal(await renewable(), false);
    });
  } finally {
    await inOwnerTransaction(
      [`DELETE FROM installation_setting WHERE setting = ANY($1)`, [nightly]],
      ...before.map((row) => [
        `INSERT INTO installation_setting (setting, value, updated_by, updated_by_name, updated_at) VALUES ($1, $2, $3, $4, $5)`,
        [row.setting, row.value, row.updated_by, row.updated_by_name, row.updated_at],
      ]),
      [`ALTER TABLE installation_setting_change DISABLE TRIGGER installation_setting_change_frozen`],
      [`DELETE FROM installation_setting_change WHERE id > $1 AND changed_by = $2`, [lastBefore[0].id, admin.sub]],
      [`ALTER TABLE installation_setting_change ENABLE TRIGGER installation_setting_change_frozen`],
    );
  }
  await check('admin lit les chiffres : ni personne, ni initiative, ni contenu (AO54 à AO56)', async () => {
    const r = await call(admin, 'GET', statisticsPath);
    assert.equal(r.status, 200, JSON.stringify(r.body));
    assert.deepEqual(Object.keys(r.body).sort(), ['guides', 'last30Days', 'lastNight', 'sinceStart']);
    const mine = r.body.guides.filter((g) => g.version === 'test-21');
    assert.deepEqual(mine.map((g) => [g.guide, g.theme, g.sessions, g.proposals.question]), [
      ['orientation', 2, null, { retained: 0, rejected: 0, pending: 2 }],
    ]);
    const text = JSON.stringify(r.body);
    for (const secret of [anOrientationInitiativeId, alice.sub, bruno.sub, 'Situation secrète', 'Quels délais']) assert.ok(!text.includes(secret), secret);
  });
  await check('admin ne lit toujours ni l’avis ni les séances (AO56)', async () => {
    assert.equal((await call(admin, 'GET', `/initiatives/${anOrientationInitiativeId}/orientation-advice`)).status, 404);
    assert.equal((await call(admin, 'GET', `/initiatives/${anOrientationInitiativeId}/questioning-session/ended`)).status, 404);
  });
} else {
  await check('sans assistant ou sans adresse d’Ollama : ni réglages de nuit ni chiffres, même pour l’administrateur (AO4)', async () => {
    assert.equal((await call(admin, 'GET', statisticsPath)).status, 404);
    for (const setting of nightly) {
      assert.equal((await call(admin, 'PUT', `${SETTINGS}/${setting}`, { value: accepted[setting] })).status, 404);
      assert.equal((await call(admin, 'DELETE', `${SETTINGS}/${setting}`)).status, 404);
    }
    const r = await call(admin, 'GET', `${SETTINGS}/assistant`);
    if (r.status === 200) {
      assert.equal(r.body.orientation, false);
      for (const { setting } of [...r.body.settings, ...r.body.history]) assert.ok(!nightly.includes(setting), setting);
    }
  });
}

console.log('\nAdministration de l’orientation — barrière 2 : base (RLS PostgreSQL)');

const WORKER = 'traitement de fond';
/** Une transaction annulée ; `as(qui, requête, paramètres)`, `qui` : un utilisateur, admin (administrateur) ou WORKER. */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async (who, query, params = []) => {
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true), set_config('app.is_assistant_worker', $3, true)`,
      [who === WORKER ? '' : who.sub, String(who === admin), String(who === WORKER)],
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
  const figures = async () => (await as(admin, 'SELECT admin_orientation_statistics(30) AS f')).rows[0].f;
  try {
    await client.query('BEGIN');
    await steps(as, figures);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}

const setSetting = `SELECT admin_set_installation_setting($1, $2, '')`;
await check('base : réglages de nuit réservés à l’administrateur, dans leurs bornes, lus par le traitement de fond (AO53)', () =>
  inTransaction(async (as) => {
    for (const user of [alice, bruno, chloe]) await assert.rejects(as(user, setSetting, ['orientationAttempts', '2']), /réservé à l’administrateur/);
    for (const [setting, value] of [
      ['orientationNightlyTime', '24:00'],
      ['orientationAttempts', '4'],
      ['orientationRetryDelayMinutes', '4'],
      ['orientationRetryDelayMinutes', '181'],
    ]) {
      await assert.rejects(as(admin, setSetting, [setting, value]), /installation_setting_nightly_run_bounds/, `${setting} ${value}`);
    }
    for (const setting of nightly) {
      await as(admin, setSetting, [setting, accepted[setting]]);
      const { rows } = await as(WORKER, 'SELECT installation_setting_value($1) AS value', [setting]);
      assert.equal(rows[0].value, accepted[setting]);
    }
    await as(admin, setSetting, ['orientationRetryDelayMinutes', '5']);
  }),
);

await check('base : chiffres réservés à l’administrateur', () =>
  inTransaction(async (as) => {
    for (const who of [alice, bruno, chloe, WORKER]) await assert.rejects(as(who, 'SELECT admin_orientation_statistics(30)'), /réservé à l’administrateur/);
  }),
);

await check('base : le dernier passage, vide, en cours puis terminé ; l’avis compte une fois réussi (AO54)', () =>
  inTransaction(async (as, figures) => {
    const produced = ({ advice }) => advice.filter((g) => g.status === 'succeeded' && g.recent).reduce((sum, g) => sum + g.adviceCount, 0);
    const before = produced(await figures());
    const J = '00000000-0000-4000-8000-000000002101';
    await as(WORKER, `INSERT INTO orientation_night (night) VALUES ('2999-01-01')`);
    let { lastNight } = await figures();
    assert.deepEqual([lastNight.queuedCount, lastNight.treatedCount, lastNight.endedAt], [0, 0, lastNight.startedAt]);
    await as(WORKER, `INSERT INTO orientation_job (id, initiative_id, night, attempts, retry_delay_minutes) VALUES ($1, $2, '2999-01-01', 1, 30)`, [J, anOrientationInitiativeId]);
    ({ lastNight } = await figures());
    assert.deepEqual([lastNight.queuedCount, lastNight.treatedCount, lastNight.endedAt], [1, 0, null]);
    const waiting = lastNight.waitingCount;
    // Le passage suivant ne remet pas en file un avis encore en attente : vide et terminé, il le signale quand même.
    await as(WORKER, `INSERT INTO orientation_night (night) VALUES ('2999-01-02')`);
    ({ lastNight } = await figures());
    assert.deepEqual([lastNight.queuedCount, lastNight.endedAt, lastNight.waitingCount], [0, lastNight.startedAt, waiting]);
    assert.ok(waiting >= 1);
    await as(WORKER, `UPDATE orientation_job SET status = 'running', read_at = now(), timeout_minutes = 20 WHERE id = $1`, [J]);
    assert.equal(produced(await figures()), before);
    await as(WORKER, `UPDATE orientation_job SET status = 'succeeded', finished_at = now() + interval '2 minutes' WHERE id = $1`, [J]);
    const after = await figures();
    assert.equal(after.lastNight.waitingCount, waiting - 1);
    assert.equal(produced(after), before + 1);
  }),
);

await check('base : un passage dont le seul avis a réussi est terminé, à la fin de cet avis (AO54)', () =>
  inTransaction(async (as, figures) => {
    const J = '00000000-0000-4000-8000-000000002104';
    await as(WORKER, `INSERT INTO orientation_night (night) VALUES ('2999-01-01')`);
    await as(WORKER, `INSERT INTO orientation_job (id, initiative_id, night, attempts, retry_delay_minutes) VALUES ($1, $2, '2999-01-01', 1, 30)`, [J, anOrientationInitiativeId]);
    await as(WORKER, `UPDATE orientation_job SET status = 'running', read_at = now(), timeout_minutes = 20 WHERE id = $1`, [J]);
    await as(WORKER, `UPDATE orientation_job SET status = 'succeeded', finished_at = now() + interval '2 minutes' WHERE id = $1`, [J]);
    const { lastNight } = await figures();
    assert.deepEqual([lastNight.queuedCount, lastNight.treatedCount], [1, 1]);
    assert.ok(lastNight.endedAt > lastNight.startedAt);
  }),
);

const ofSection = (rows) => rows.filter((g) => g.guideVersion?.startsWith('test-21b'));
await check('base : propositions de l’avis par thème et par sorte ; remplacé, ses choix restent, ses « en attente » partent (AO55)', () =>
  inTransaction(async (as, figures) => {
    const A = '00000000-0000-4000-8000-000000002102';
    // L'avis de l'initiative : celui du test d'API s'il existe, sinon un nouveau.
    await as(
      WORKER,
      `INSERT INTO orientation_advice (id, initiative_id, read_at, locale, guide_version, situation, theme, theme_reason, to_do, proposals, read_elements)
       VALUES ($1, $2, now(), 'fr', 'test-21b', 'S', 2, 'R', '[]', $3, '[]')
       ON CONFLICT (initiative_id) DO UPDATE SET id = $1, guide_version = 'test-21b', theme = 2, proposals = $3`,
      [A, anOrientationInitiativeId, JSON.stringify(proposals)],
    );
    await as(alice, `INSERT INTO orientation_retained_proposal (advice_id, proposal_index, initiative_id, kind, guide_version, element_id) VALUES ($1, 0, $2, 'risk', 'test-21b', gen_random_uuid())`, [A, anOrientationInitiativeId]);
    // Un thème écrit à la main ne compte pas : la base note celui de l'avis.
    await as(bruno, `INSERT INTO orientation_rejected_proposal (advice_id, proposal_index, initiative_id, kind, title, guide_version, theme) VALUES ($1, 1, $2, 'question', 'Quels délais ?', 'test-21b', 7)`, [A, anOrientationInitiativeId]);
    const mine = async () =>
      ofSection((await figures()).proposals)
        .map((g) => `${g.guide} ${g.theme} ${g.kind} ${g.choice} ${g.proposalCount}`)
        .sort();
    assert.deepEqual(await mine(), ['orientation 2 question pending 1', 'orientation 2 question rejected 1', 'orientation 2 risk retained 1']);
    await as(WORKER, `UPDATE orientation_advice SET id = gen_random_uuid(), guide_version = 'test-21c', theme = 5, proposals = '[]' WHERE initiative_id = $1`, [anOrientationInitiativeId]);
    assert.deepEqual(await mine(), ['orientation 2 question rejected 1', 'orientation 2 risk retained 1']);
  }),
);

await check('base : une séance compte sous la version de sa conclusion, sans être lisible par l’administrateur ; effacée, elle n’y compte plus (AO55, AO56)', () =>
  inTransaction(async (as, figures) => {
    const S = '00000000-0000-4000-8000-000000002103';
    const turn = async (number, kind, decidedBy, version, outcome) => {
      const { rows } = await as(
        bruno,
        `INSERT INTO questioning_turn (session_id, initiative_id, author_id, number, locale, kind, decided_by) VALUES ($1, $2, $3, $4, 'fr', $5, $6) RETURNING id`,
        [S, anOrientationInitiativeId, bruno.sub, number, kind, decidedBy],
      );
      await as(WORKER, `UPDATE questioning_turn SET status = 'running', read_at = now(), timeout_minutes = 20, guide_version = $2 WHERE id = $1`, [rows[0].id, version]);
      await as(WORKER, `UPDATE questioning_turn SET status = $2, ${outcome.set} WHERE id = $1`, [rows[0].id, outcome.status ?? 'answered', ...outcome.params]);
      return rows[0].id;
    };
    const sessions = async () => ofSection((await figures()).sessions);
    await as(bruno, 'INSERT INTO questioning_session (id, initiative_id, author_id, theme) VALUES ($1, $2, $3, 4)', [S, anOrientationInitiativeId, bruno.sub]);
    const first = await turn(1, 'turn', null, 'test-21b1', { set: `questions = '["Qui décide ?"]'`, params: [] });
    const expected = { theme: 4, sessionCount: 1, turnCount: 1 };
    assert.deepEqual(await sessions(), [{ ...expected, guideVersion: 'test-21b1', status: 'open', decidedBy: null }]);

    await as(bruno, `UPDATE questioning_turn SET answers = '["La direction"]' WHERE id = $1`, [first]);
    // Un tour échoué sous une version plus récente ne lui attribue pas la séance (décision du 25.12.2026).
    await turn(2, 'turn', null, 'test-21b9', { status: 'failed', set: `failure_reason = 'timeout'`, params: [] });
    assert.deepEqual(await sessions(), [{ ...expected, guideVersion: 'test-21b1', status: 'open', decidedBy: null }]);
    await turn(2, 'conclusion', 'author', 'test-21b2', { set: `synthesis = 'S', proposals = $3`, params: [JSON.stringify(proposals)] });
    await as(WORKER, `UPDATE questioning_session SET status = 'concluded' WHERE id = $1`, [S]);
    await as(WORKER, `INSERT INTO session_note (session_id, initiative_id, author_id, text) VALUES ($1, $2, $3, 'Note')`, [S, anOrientationInitiativeId, bruno.sub]);
    await as(bruno, `INSERT INTO session_rejected_proposal (session_id, proposal_index, initiative_id, kind, title, guide_version) VALUES ($1, 0, $2, 'risk', 'Amende', 'test-21b2')`, [S, anOrientationInitiativeId]);
    assert.deepEqual(await sessions(), [{ ...expected, guideVersion: 'test-21b2', status: 'concluded', decidedBy: 'author' }]);
    const choices = ofSection((await figures()).proposals).map((g) => `${g.guide} ${g.theme} ${g.kind} ${g.choice} ${g.proposalCount}`);
    assert.deepEqual(choices.sort(), ['questioning 4 question pending 2', 'questioning 4 risk rejected 1']);

    for (const table of ['questioning_session', 'questioning_turn', 'session_note', 'session_rejected_proposal', 'orientation_advice', 'orientation_job']) {
      assert.equal((await as(admin, `SELECT 1 FROM ${table} WHERE initiative_id = $1`, [anOrientationInitiativeId])).rowCount, 0, table);
    }
    assert.equal((await as(bruno, 'DELETE FROM questioning_session WHERE id = $1', [S])).rowCount, 1);
    assert.deepEqual(await sessions(), []);
    assert.deepEqual(ofSection((await figures()).proposals), []);
  }),
);
