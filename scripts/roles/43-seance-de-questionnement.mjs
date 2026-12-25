// Séance de questionnement (carte « assistant qui oriente le BA », ticket 18 ;
// spécification AO4, AO33 à AO40, AO43, AO57, AO58). alice propriétaire, bruno
// contributeur, chloé lectrice ; admin non membre. Aucun tour n'est posé à Ollama :
// ses questions sont écrites ici, comme le ferait le traitement de fond.
import { admin, alice, assert, bruno, call, check, chloe, code, env, inOwnerTransaction, pg } from './commun.mjs';

console.log('\nSéance de questionnement — barrière 1 : API (guards NestJS)');
export let sqInitiativeId;
export let sqOtherInitiativeId;
const path = (suffix = '') => `/initiatives/${sqInitiativeId}/questioning-session${suffix}`;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;
const start = (user, theme = 3) => call(user, 'POST', path(), { theme, locale: 'fr' });
const current = async (user) => (await call(user, 'GET', path())).body?.session ?? null;

/** Le tour en file reçoit ses questions, comme si l'assistant avait répondu. */
const answerPending = (user) =>
  inOwnerTransaction(
    [`SELECT set_config('app.is_assistant_worker', 'true', true)`, []],
    [
      `UPDATE questioning_turn SET status = 'running', read_at = now(), timeout_minutes = 20, guide_version = 'test'
        WHERE author_id = $1 AND initiative_id = $2 AND status = 'pending'`,
      [user.sub, sqInitiativeId],
    ],
    [
      `UPDATE questioning_turn SET status = 'answered', questions = '["Qui décide ?", "Quel délai ?"]'
        WHERE author_id = $1 AND initiative_id = $2 AND status = 'running'`,
      [user.sub, sqInitiativeId],
    ],
  );

await check('alice crée l’initiative et une autre où elle est seule', async () => {
  const create = async (suffix, name) => {
    const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}${suffix}`, name });
    assert.equal(r.status, 201);
    return r.body.id;
  };
  sqInitiativeId = await create('SQ', 'Séance');
  sqOtherInitiativeId = await create('SR', 'Autre séance');
  assert.equal((await call(alice, 'POST', `/initiatives/${sqInitiativeId}/members`, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', `/initiatives/${sqInitiativeId}/members`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
});

if (offered) {
  await check('chloé (lectrice) ne lance pas de séance : 403 ; admin (non-membre) : 404 (AO34)', async () => {
    assert.equal((await start(chloe)).status, 403);
    assert.equal((await start(admin)).status, 404);
    assert.equal((await call(admin, 'GET', path())).status, 404);
  });
  await check('un thème de 1 à 8 seulement (AO33)', async () => {
    for (const theme of [0, 9, 'outside']) assert.equal((await start(bruno, theme)).status, 400);
  });
  await check('initiative archivée : aucune séance ne se lance (AO34)', async () => {
    assert.equal((await call(alice, 'PUT', `/initiatives/${sqInitiativeId}/archive`)).status, 200);
    assert.equal((await start(bruno)).status, 403);
    assert.equal((await call(alice, 'DELETE', `/initiatives/${sqInitiativeId}/archive`)).status, 200);
  });
  await check('avec une demande non terminée ailleurs : refus d’AS3, aucune séance créée (AO40)', async () => {
    const asked = await call(bruno, 'POST', `/initiatives/${sqInitiativeId}/assistant-requests`, { usage: 'status_review', mode: 'quick', locale: 'fr' });
    assert.equal(asked.status, 201, JSON.stringify(asked.body));
    const r = await start(bruno);
    assert.deepEqual([r.status, r.body.refusal, r.body.usage], [409, 'unfinished', 'status_review']);
    assert.equal(await current(bruno), null);
    assert.equal((await call(bruno, 'DELETE', `/initiatives/${sqInitiativeId}/assistant-requests/${asked.body.id}`)).status, 204);
  });
  await check('bruno (contributeur) lance une séance : tour 1 en file ; le bouton d’un autre thème la rouvre (AO34)', async () => {
    const r = await start(bruno);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual([r.body.session.theme, r.body.session.turns.map((t) => [t.number, t.status])], [3, [[1, 'pending']]]);
    const other = await start(bruno, 5);
    assert.deepEqual([other.body.session.id, other.body.session.theme], [r.body.session.id, 3]);
  });
  await check('le tour en file compte comme la demande non terminée de bruno (AS3, AO40)', async () => {
    const r = await call(bruno, 'POST', `/initiatives/${sqInitiativeId}/assistant-requests`, { usage: 'status_review', mode: 'quick', locale: 'fr' });
    assert.deepEqual([r.status, r.body.refusal, r.body.usage], [409, 'unfinished', 'questioning_session']);
  });
  await check('ni alice (propriétaire), ni chloé, ni admin ne voient la séance de bruno (AO33, AO58)', async () => {
    assert.equal(await current(alice), null);
    assert.equal(await current(chloe), null);
    assert.equal((await call(admin, 'GET', path())).status, 404);
  });

  await answerPending(bruno);
  const unreadTurns = async (user) =>
    (await call(user, 'GET', '/assistant-requests/unread')).body.turns.filter((t) => t.initiative.id === sqInitiativeId);
  await check('tour prêt : un avis non lu pour bruno seul, jusqu’à l’ouverture du panneau (AO40)', async () => {
    const [turn] = await unreadTurns(bruno);
    assert.deepEqual([turn.theme, turn.status], [3, 'answered']);
    for (const user of [alice, chloe, admin]) assert.deepEqual(await unreadTurns(user), []);
    const { id } = await current(bruno);
    // Ouvrir la séance d'un autre est sans effet.
    assert.equal((await call(alice, 'POST', path(`/${id}/open`))).status, 204);
    assert.equal((await unreadTurns(bruno)).length, 1);
    assert.equal((await call(bruno, 'POST', path(`/${id}/open`))).status, 204);
    assert.deepEqual(await unreadTurns(bruno), []);
  });
  await check('répondre met le tour 2 en file ; une réponse vide est « sans réponse » (AO36)', async () => {
    const { id } = await current(bruno);
    const send = (user, answers, turn = 1) => call(user, 'POST', path(`/${id}/answers`), { turn, answers, locale: 'en' });
    assert.equal((await send(alice, ['a', 'b'])).status, 404);
    assert.equal((await send(chloe, ['a', 'b'])).status, 403);
    assert.equal((await send(bruno, ['une seule'])).status, 400, 'une réponse par question');
    assert.equal((await send(bruno, ['x'.repeat(2001), ''])).status, 400);
    const r = await send(bruno, ['La direction', '  ']);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual(r.body.session.turns.map((t) => [t.number, t.status, t.answers]), [
      [1, 'answered', ['La direction', null]],
      [2, 'pending', null],
    ]);
    const again = await send(bruno, ['autre', 'autre']);
    assert.deepEqual([again.status, again.body.refusal], [409, 'notCurrentTurn']);
  });
  await check('une demande ailleurs refuse les réponses, qui ne sont pas gardées (AO40)', async () => {
    await answerPending(bruno);
    const asked = await call(bruno, 'POST', `/initiatives/${sqInitiativeId}/assistant-requests`, { usage: 'status_review', mode: 'quick', locale: 'fr' });
    assert.equal(asked.status, 201, JSON.stringify(asked.body));
    const { id } = await current(bruno);
    const r = await call(bruno, 'POST', path(`/${id}/answers`), { turn: 2, answers: ['a', 'b'], locale: 'fr' });
    assert.deepEqual([r.status, r.body.refusal], [409, 'unfinished']);
    assert.equal((await current(bruno)).turns.at(-1).answers, null);
    assert.equal((await call(bruno, 'DELETE', `/initiatives/${sqInitiativeId}/assistant-requests/${asked.body.id}`)).status, 204);
  });
} else {
  await check('sans assistant ou sans adresse d’Ollama, les routes n’existent pas (AO4)', async () => {
    assert.equal((await call(bruno, 'GET', path())).status, 404);
    assert.equal((await start(bruno)).status, 404);
  });
}

console.log('\nSéance de questionnement — barrière 2 : base (RLS PostgreSQL)');

const newSession = `INSERT INTO questioning_session (id, initiative_id, author_id, theme) VALUES ($1, $2, $3, 4)`;
const newTurn = `INSERT INTO questioning_turn (id, session_id, initiative_id, author_id, number, locale) VALUES ($1, $2, $3, $4, $5, 'fr')`;
const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const S = uuid(1);
const T = uuid(11);

/**
 * Une transaction annulée, avec la séance d'alice sur l'autre initiative, où elle est
 * seule : rien n'y dépend de ce qui précède. `as(qui, requête, paramètres)`.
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
    await as({ user: alice }, newSession, [S, sqOtherInitiativeId, alice.sub]);
    await as({ user: alice }, newTurn, [T, S, sqOtherInitiativeId, alice.sub, 1]);
    await steps(as);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}
const run = (as) =>
  as({ worker: true }, `UPDATE questioning_turn SET status = 'running', read_at = now(), timeout_minutes = 20, guide_version = 'test' WHERE id = $1`, [T]);
const reply = async (as) => {
  await run(as);
  await as({ worker: true }, `UPDATE questioning_turn SET status = 'answered', questions = '["Q ?"]' WHERE id = $1`, [T]);
};

await check('séance et tours vus de leur auteur seul, jamais de l’administrateur ni de l’avis (AO33, AO58)', () =>
  inTransaction(async (as) => {
    for (const table of ['questioning_session', 'questioning_turn']) {
      const count = async (who) => (await as(who, `SELECT 1 FROM ${table} WHERE initiative_id = $1`, [sqOtherInitiativeId])).rowCount;
      assert.equal(await count({ user: alice }), 1);
      assert.equal(await count({ user: bruno }), 0);
      assert.equal(await count({ user: admin, isAdmin: true }), 0);
      assert.equal(await count({ reads: sqOtherInitiativeId }), 0);
    }
  }),
);
await check('un autre membre ne voit pas la séance ; l’auteur parti ne la voit plus (AO33, AO43)', () =>
  inTransaction(async (as) => {
    const add = 'INSERT INTO initiative_member (initiative_id, user_id, role) VALUES ($1, $2, $3)';
    await as({ user: alice }, add, [sqOtherInitiativeId, bruno.sub, 'contributor']);
    await as({ user: bruno }, newSession, [uuid(2), sqOtherInitiativeId, bruno.sub]);
    const seen = async (user) =>
      (await as({ user }, 'SELECT id FROM questioning_session WHERE initiative_id = $1', [sqOtherInitiativeId])).rows.map((r) => r.id);
    assert.deepEqual([await seen(alice), await seen(bruno)], [[S], [uuid(2)]]);
    await as({ user: alice }, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [sqOtherInitiativeId, bruno.sub]);
    assert.deepEqual(await seen(bruno), []);
  }),
);
await check('ni lecteur, ni au nom d’un autre ; une séance ouverte par personne et par initiative (AO34)', () =>
  inTransaction(async (as) => {
    await assert.rejects(as({ user: chloe }, newSession, [uuid(2), sqInitiativeId, chloe.sub]), /row-level security/);
    await assert.rejects(as({ user: alice }, newSession, [uuid(2), sqInitiativeId, bruno.sub]), /row-level security/);
    await assert.rejects(as({ worker: true }, newSession, [uuid(2), sqInitiativeId, alice.sub]), /row-level security/);
    await assert.rejects(as({ user: alice }, newSession, [uuid(2), sqOtherInitiativeId, alice.sub]), /questioning_session_one_open/);
    await as({ user: alice }, newSession, [uuid(2), sqInitiativeId, alice.sub]);
  }),
);
await check('initiative archivée : ni séance ni réponse (AO34, AO43)', () =>
  inTransaction(async (as) => {
    await reply(as);
    await as({ user: alice }, 'UPDATE initiative SET archived_at = now() WHERE id = ANY($1)', [[sqInitiativeId, sqOtherInitiativeId]]);
    await assert.rejects(as({ user: alice }, newSession, [uuid(2), sqInitiativeId, alice.sub]), /row-level security/);
    await assert.rejects(as({ user: alice }, `UPDATE questioning_turn SET answers = '["R"]' WHERE id = $1`, [T]), /réservé à un contributeur/);
    // La lire et l'ouvrir restent permis.
    assert.equal((await as({ user: alice }, 'UPDATE questioning_turn SET opened_at = now() WHERE id = $1', [T])).rowCount, 1);
  }),
);
await check('une seule chose non terminée par personne, demande ou tour (AS3, AO40)', () =>
  inTransaction(async (as) => {
    const request = `INSERT INTO assistant_request (id, initiative_id, usage, mode, locale) VALUES (gen_random_uuid(), $1, 'status_review', 'quick', 'fr')`;
    await assert.rejects(as({ user: alice }, request, [sqInitiativeId]), (e) => e.constraint === 'assistant_request_one_unfinished');
    assert.deepEqual((await as({ user: alice }, 'SELECT * FROM my_unfinished_assistant_request()')).rows, [
      { usage: 'questioning_session', status: 'pending' },
    ]);
    await reply(as);
    await as({ user: alice }, request, [sqInitiativeId]);
    await as({ user: alice }, `UPDATE questioning_turn SET answers = '["R"]' WHERE id = $1`, [T]);
    await assert.rejects(
      as({ user: alice }, newTurn, [uuid(12), S, sqOtherInitiativeId, alice.sub, 2]),
      (e) => e.constraint === 'assistant_request_one_unfinished',
    );
  }),
);
await check('seul le traitement de fond fait avancer un tour ; l’auteur répond une fois (AO36, AO40)', () =>
  inTransaction(async (as) => {
    const forged = `UPDATE questioning_turn SET status = 'answered', questions = '["Q ?"]' WHERE id = $1`;
    await assert.rejects(as({ user: alice }, forged, [T]), /seul le traitement de fond/);
    await run(as);
    await assert.rejects(as({ worker: true }, `UPDATE questioning_turn SET answers = '["R"]' WHERE id = $1`, [T]), /questioning_turn|seul son auteur/);
    await as({ worker: true }, `UPDATE questioning_turn SET status = 'answered', questions = '["Q ?"]' WHERE id = $1`, [T]);
    const answer = (value) => as({ user: alice }, 'UPDATE questioning_turn SET answers = $2 WHERE id = $1', [T, JSON.stringify(value)]);
    await assert.rejects(as({ user: alice }, `UPDATE questioning_turn SET questions = '["Autre ?"]' WHERE id = $1`, [T]), /seul le traitement de fond/);
    await assert.rejects(answer(['a', 'b']), /réponses à un tour refusées/);
    await assert.rejects(answer(['x'.repeat(2001)]), /réponses à un tour refusées/);
    await assert.rejects(as({ user: alice }, newTurn, [uuid(12), S, sqOtherInitiativeId, alice.sub, 2]), /un tour suit le précédent/);
    assert.equal((await answer([null])).rowCount, 1);
    await assert.rejects(answer(['trop tard']), /réponses à un tour refusées/);
    await assert.rejects(as({ user: alice }, newTurn, [uuid(12), S, sqOtherInitiativeId, alice.sub, 3]), /un tour suit le précédent/);
    await as({ user: alice }, newTurn, [uuid(12), S, sqOtherInitiativeId, alice.sub, 2]);
  }),
);
