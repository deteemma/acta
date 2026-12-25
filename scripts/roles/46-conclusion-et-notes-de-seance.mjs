// Conclusion et notes de séance (carte « assistant qui oriente le BA », ticket 19 ;
// spécification AO28, AO32, AO36, AO38, AO44, AO46 à AO48, AO57, AO58). alice
// propriétaire, bruno contributeur, chloé lectrice ; admin non membre. Rien n'est
// posé à Ollama : questions, conclusion et note sont écrites ici, comme le ferait
// le traitement de fond.
import { admin, alice, assert, bruno, call, check, chloe, code, env, inOwnerTransaction, pg } from './commun.mjs';

console.log('\nConclusion et notes de séance — barrière 1 : API (guards NestJS)');
export let csInitiativeId;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;
const path = (resource) => `/initiatives/${csInitiativeId}/${resource}`;
const session = (suffix = '') => path(`questioning-session${suffix}`);

const proposals = [
  { kind: 'risk', title: 'Amende', text: 'T', justification: 'J', probability: 'low', impact: 'high' },
  { kind: 'question', title: 'Quels délais ?', text: 'T', justification: 'J', stakeholderIds: [] },
  { kind: 'action', title: 'Atelier', text: 'T', justification: 'J', taskId: '4.1', techniqueId: null },
];
const AS_WORKER = [`SELECT set_config('app.is_assistant_worker', 'true', true)`, []];
const RUN = `UPDATE questioning_turn SET status = 'running', read_at = now(), timeout_minutes = 20, guide_version = 'test-19'
  WHERE author_id = $1 AND initiative_id = $2 AND status = 'pending'`;

/** Le tour en file reçoit une question. */
const answerPending = (user) =>
  inOwnerTransaction(AS_WORKER, [RUN, [user.sub, csInitiativeId]], [
    `UPDATE questioning_turn SET status = 'answered', questions = '["Qui décide ?"]'
      WHERE author_id = $1 AND initiative_id = $2 AND status = 'running'`,
    [user.sub, csInitiativeId],
  ]);
/** La conclusion en file est reçue : la séance est conclue, sa note écrite. */
const concludePending = (user, id, note) =>
  inOwnerTransaction(
    AS_WORKER,
    [RUN, [user.sub, csInitiativeId]],
    [`UPDATE questioning_turn SET status = 'answered', synthesis = 'Synthèse', proposals = $2 WHERE session_id = $1 AND kind = 'conclusion'`, [id, JSON.stringify(proposals)]],
    [`UPDATE questioning_session SET status = 'concluded' WHERE id = $1`, [id]],
    [`INSERT INTO session_note (session_id, initiative_id, author_id, text) VALUES ($1, $2, $3, $4)`, [id, csInitiativeId, user.sub, note]],
  );

await check('alice crée l’initiative, bruno contributeur, chloé lectrice', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}CS`, name: 'Conclusion' });
  assert.equal(r.status, 201);
  csInitiativeId = r.body.id;
  assert.equal((await call(alice, 'POST', path('members'), { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', path('members'), { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
});

if (offered) {
  let id;
  const read = async (user, which = id) => (await call(user, 'GET', session(`/${which}`))).body?.session ?? null;
  const rejection = (index, which = id) => session(`/${which}/proposals/${index}/rejection`);
  const conclude = (user, answers = ['La direction'], turn = 1) =>
    call(user, 'POST', session(`/${id}/conclusion`), { turn, answers, locale: 'fr' });

  await check('« Conclure maintenant » envoie les réponses avec la demande ; ni un autre membre, ni une lectrice (AO36)', async () => {
    id = (await call(bruno, 'POST', session(), { theme: 3, locale: 'fr' })).body.session.id;
    await answerPending(bruno);
    assert.equal((await conclude(alice)).status, 404);
    assert.equal((await conclude(chloe)).status, 403);
    assert.equal((await conclude(admin)).status, 404);
    const r = await conclude(bruno);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual(r.body.session.turns.map((t) => [t.kind, t.number, t.status, t.answers]), [
      ['turn', 1, 'answered', ['La direction']],
      ['conclusion', 2, 'pending', null],
    ]);
    assert.equal(r.body.session.conclusion, null);
    assert.equal((await conclude(bruno)).status, 409, 'déjà demandée');
  });

  await concludePending(bruno, id, 'Note de bruno');
  await check('la conclusion reçue : synthèse, propositions et note, vues de bruno seul ; plus aucun tour (AO44, AO46)', async () => {
    assert.equal((await call(bruno, 'GET', session())).body.session, null, 'la séance n’est plus ouverte');
    const seen = await read(bruno);
    assert.deepEqual([seen.status, seen.conclusion.synthesis, seen.conclusion.note], ['concluded', 'Synthèse', 'Note de bruno']);
    assert.deepEqual(seen.conclusion.proposals.map((p) => p.title), ['Amende', 'Quels délais ?', 'Atelier']);
    for (const user of [alice, chloe]) assert.equal(await read(user), null);
    assert.equal((await call(admin, 'GET', session(`/${id}`))).status, 404);
    assert.equal((await conclude(bruno, ['x'], 2)).status, 404);
  });
  await check('la conclusion est un avis non lu de bruno seul, qui mène à elle (AO40)', async () => {
    const unread = async (user) => (await call(user, 'GET', '/assistant-requests/unread')).body.turns.filter((t) => t.initiative.id === csInitiativeId);
    assert.deepEqual((await unread(bruno)).map((t) => t.endedSessionId), [id]);
    for (const user of [alice, chloe, admin]) assert.deepEqual(await unread(user), []);
    assert.equal((await call(bruno, 'POST', session(`/${id}/open`))).status, 204);
    assert.deepEqual(await unread(bruno), []);
  });
  await check('la liste de ses séances terminées : les siennes seulement (décision du 25.12.2026)', async () => {
    const list = async (user) => (await call(user, 'GET', session('/ended'))).body;
    assert.deepEqual((await list(bruno)).map((s) => [s.id, s.theme]), [[id, 3]]);
    for (const user of [alice, chloe]) assert.deepEqual(await list(user), []);
    assert.equal((await call(admin, 'GET', session('/ended'))).status, 404);
  });
  await check('bruno écarte une proposition : marque visible de lui seul, rien dans l’avis ni sa liste (AO28, AO32, AO38)', async () => {
    assert.equal((await call(alice, 'PUT', rejection(0))).status, 400);
    assert.equal((await call(chloe, 'PUT', rejection(0))).status, 403);
    assert.equal((await call(admin, 'PUT', rejection(0))).status, 404);
    assert.equal((await call(bruno, 'PUT', rejection(9))).body.refusal, 'proposalNotOffered');
    assert.equal((await call(bruno, 'PUT', rejection(0))).status, 204);
    assert.deepEqual((await read(bruno)).conclusion.rejected.map((r) => r.index), [0]);
    const { rowCount } = await inOwnerTransaction([`SELECT 1 FROM orientation_rejected_proposal WHERE initiative_id = $1`, [csInitiativeId]]);
    assert.equal(rowCount, 0);
  });
  await check('écartée, elle ne se retient pas ; retenue, elle crée l’élément marqué et ne s’écarte plus (AO26, AO28)', async () => {
    const retain = (user, type, title, index) => call(user, 'POST', path('tickets'), { type, title, proposal: { sessionId: id, index } });
    const refused = await retain(bruno, 'risk', 'Amende', 0);
    assert.deepEqual([refused.status, refused.body.refusal], [409, 'proposalRejected']);
    assert.equal((await retain(alice, 'question', 'Quels délais ?', 1)).body.refusal, 'proposalSessionErased');
    const r = await retain(bruno, 'question', 'Quels délais ?', 1);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    const [kept] = (await read(bruno)).conclusion.retained;
    assert.deepEqual([kept.index, kept.element.id], [1, r.body.id]);
    assert.equal((await call(bruno, 'PUT', rejection(1))).body.refusal, 'proposalAlreadyRetained');
    assert.equal((await retain(bruno, 'question', 'Quels délais ?', 1)).body.refusal, 'proposalAlreadyRetained');
  });
  await check('revenir sur ce choix retire la proposition de sa liste (AO32)', async () => {
    assert.equal((await call(bruno, 'DELETE', rejection(0))).status, 204);
    assert.deepEqual((await read(bruno)).conclusion.rejected, []);
  });
  await check('effacer la note : son auteur seul, même sur une initiative archivée ; la séance reste (AO48, AO57)', async () => {
    const erase = (user) => call(user, 'DELETE', session(`/${id}/note`));
    for (const user of [alice, chloe]) assert.equal((await erase(user)).status, 204, 'sans effet');
    assert.equal((await erase(admin)).status, 404);
    assert.equal((await read(bruno)).conclusion.note, 'Note de bruno');
    assert.equal((await call(alice, 'PUT', `/initiatives/${csInitiativeId}/archive`)).status, 200);
    assert.equal((await call(bruno, 'PUT', rejection(0))).status, 403);
    assert.equal((await call(bruno, 'DELETE', rejection(0))).status, 403);
    assert.equal((await conclude(bruno)).status, 403);
    const kept = await call(bruno, 'POST', path('tickets'), { type: 'action', title: 'Atelier', proposal: { sessionId: id, index: 2 } });
    assert.equal(kept.status, 403);
    assert.equal((await erase(bruno)).status, 204);
    const after = await read(bruno);
    assert.deepEqual([after.status, after.conclusion.synthesis, after.conclusion.note], ['concluded', 'Synthèse', null]);
    assert.equal((await call(alice, 'DELETE', `/initiatives/${csInitiativeId}/archive`)).status, 200);
  });
} else {
  await check('sans assistant ou sans adresse d’Ollama, les routes n’existent pas (AO4)', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    assert.equal((await call(bruno, 'GET', session('/ended'))).status, 404);
    assert.equal((await call(bruno, 'GET', session(`/${id}`))).status, 404);
    assert.equal((await call(bruno, 'POST', session(`/${id}/conclusion`), { turn: 1, answers: ['a'], locale: 'fr' })).status, 404);
    assert.equal((await call(bruno, 'PUT', session(`/${id}/proposals/0/rejection`))).status, 404);
    assert.equal((await call(bruno, 'DELETE', session(`/${id}/note`))).status, 404);
  });
}

console.log('\nConclusion et notes de séance — barrière 2 : base (RLS PostgreSQL)');

const uuid = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const S = uuid(1901);
const T = uuid(1911);
const C = uuid(1912);
const WORKER = { worker: true };

/**
 * Une transaction annulée, avec une séance de bruno dont la conclusion est en file.
 * `as(qui, requête, paramètres)`, `qui` : { user }, { worker }, ou { reads }, le
 * passage de nuit qui lit l'initiative pour l'avis.
 */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async ({ user, worker = false, reads = '' }, query, params = []) => {
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true),
              set_config('app.is_assistant_worker', $3, true), set_config('app.orientation_initiative_id', $4, true)`,
      [user?.sub ?? '', String(user === admin), String(worker), reads],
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
    await as({ user: bruno }, 'INSERT INTO questioning_session (id, initiative_id, author_id, theme) VALUES ($1, $2, $3, 4)', [S, csInitiativeId, bruno.sub]);
    await as({ user: bruno }, newTurn, [T, S, csInitiativeId, bruno.sub, 1, 'turn', null]);
    await run(as, T);
    await as(WORKER, `UPDATE questioning_turn SET status = 'answered', questions = '["Q ?"]' WHERE id = $1`, [T]);
    await as({ user: bruno }, `UPDATE questioning_turn SET answers = '["R"]' WHERE id = $1`, [T]);
    await steps(as);
  } finally {
    await client.query('ROLLBACK').catch(() => undefined);
    await client.end();
  }
}
const newTurn = `INSERT INTO questioning_turn (id, session_id, initiative_id, author_id, number, kind, decided_by, locale)
  VALUES ($1, $2, $3, $4, $5, $6, $7, 'fr')`;
const run = (as, id) =>
  as(WORKER, `UPDATE questioning_turn SET status = 'running', read_at = now(), timeout_minutes = 20, guide_version = 'test-19' WHERE id = $1`, [id]);
const askConclusion = (as) => as({ user: bruno }, newTurn, [C, S, csInitiativeId, bruno.sub, 2, 'conclusion', 'author']);
const closeSession = `UPDATE questioning_session SET status = 'concluded' WHERE id = $1`;
const newNote = `INSERT INTO session_note (session_id, initiative_id, author_id, text) VALUES ($1, $2, $3, 'Note')`;
const receive = (as, id = C) =>
  as(WORKER, `UPDATE questioning_turn SET status = 'answered', synthesis = 'S', proposals = $2 WHERE id = $1`, [id, JSON.stringify(proposals)]);
const concluded = async (as) => {
  await askConclusion(as);
  await run(as, C);
  await receive(as);
  await as(WORKER, closeSession, [S]);
  await as(WORKER, newNote, [S, csInitiativeId, bruno.sub]);
};
const reject = `INSERT INTO session_rejected_proposal (session_id, proposal_index, initiative_id, kind, title, guide_version)
  VALUES ($1, $2, $3, $4, $5, 'test-19')`;
const retain = `INSERT INTO session_retained_proposal (session_id, proposal_index, initiative_id, kind, guide_version, element_id)
  VALUES ($1, $2, $3, $4, 'test-19', gen_random_uuid())`;
const risk = () => [S, 0, csInitiativeId, 'risk', 'Amende'];

await check('note, propositions écartées et retenues d’un BA : lui seul, ni les membres, ni l’administrateur, ni l’avis (AO38, AO58)', () =>
  inTransaction(async (as) => {
    await concluded(as);
    await as({ user: bruno }, reject, risk());
    await as({ user: bruno }, retain, [S, 1, csInitiativeId, 'question']);
    for (const table of ['session_note', 'session_rejected_proposal', 'session_retained_proposal', 'questioning_turn']) {
      const count = async (who) => (await as(who, `SELECT 1 FROM ${table} WHERE session_id = $1`, [S])).rowCount;
      assert.ok((await count({ user: bruno })) > 0, table);
      for (const user of [alice, chloe, admin]) assert.equal(await count({ user }), 0, table);
      assert.equal(await count({ reads: csInitiativeId }), 0, `${table} : absente des données de l’avis`);
    }
    // Parti de l'initiative, il ne voit plus rien.
    await as({ user: alice }, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [csInitiativeId, bruno.sub]);
    assert.equal((await as({ user: bruno }, 'SELECT 1 FROM session_note WHERE session_id = $1', [S])).rowCount, 0);
  }),
);
await check('seul le traitement de fond conclut et écrit la note, une fois la conclusion reçue (AO44, AO46)', () =>
  inTransaction(async (as) => {
    await assert.rejects(as({ user: bruno }, newTurn, [C, S, csInitiativeId, bruno.sub, 2, 'conclusion', 'assistant']), /row-level security/);
    await askConclusion(as);
    await assert.rejects(as(WORKER, closeSession, [S]), /row-level security/);
    await assert.rejects(as(WORKER, newNote, [S, csInitiativeId, bruno.sub]), /row-level security/);
    await run(as, C);
    await receive(as);
    await assert.rejects(as({ user: bruno }, closeSession, [S]), /row-level security/);
    await as(WORKER, closeSession, [S]);
    await assert.rejects(as({ user: bruno }, newNote, [S, csInitiativeId, bruno.sub]), /row-level security/);
    await assert.rejects(as({ user: bruno }, newTurn, [uuid(1913), S, csInitiativeId, bruno.sub, 3, 'turn', null]), /un tour suit le précédent|séance/);
    // La note est celle de l'auteur de la séance.
    await assert.rejects(as(WORKER, newNote, [S, csInitiativeId, alice.sub]), (e) => e.constraint === 'session_note_session');
    await as(WORKER, newNote, [S, csInitiativeId, bruno.sub]);
  }),
);
await check('l’assistant peut conclure de lui-même à un tour en cours ; l’auteur ne réécrit pas la conclusion (AO36)', () =>
  inTransaction(async (as) => {
    await as({ user: bruno }, newTurn, [C, S, csInitiativeId, bruno.sub, 2, 'turn', null]);
    await run(as, C);
    await as(
      WORKER,
      `UPDATE questioning_turn SET status = 'answered', kind = 'conclusion', decided_by = 'assistant', synthesis = 'S', proposals = '[]' WHERE id = $1`,
      [C],
    );
    await assert.rejects(as({ user: bruno }, `UPDATE questioning_turn SET synthesis = 'Autre' WHERE id = $1`, [C]), /seul le traitement de fond/);
    await assert.rejects(as({ user: bruno }, `UPDATE questioning_turn SET answers = '["R"]' WHERE id = $1`, [C]), /réponses à un tour refusées/);
  }),
);
await check('retenir ou écarter : l’auteur contributeur, une proposition de sa conclusion telle qu’elle est, l’un ou l’autre (AO28, AO57)', () =>
  inTransaction(async (as) => {
    await concluded(as);
    await assert.rejects(as({ user: alice }, reject, risk()), /row-level security/);
    await assert.rejects(as({ user: alice }, retain, [S, 1, csInitiativeId, 'question']), /row-level security/);
    await assert.rejects(as({ user: bruno }, reject, [S, 0, csInitiativeId, 'risk', 'Autre titre']), /row-level security/);
    await assert.rejects(as({ user: bruno }, retain, [S, 1, csInitiativeId, 'risk']), /row-level security/);
    await as({ user: bruno }, reject, risk());
    await assert.rejects(as({ user: bruno }, retain, [S, 0, csInitiativeId, 'risk']), /row-level security/);
    await as({ user: bruno }, retain, [S, 2, csInitiativeId, 'action']);
    await assert.rejects(as({ user: bruno }, reject, [S, 2, csInitiativeId, 'action', 'Atelier']), /row-level security/);
    const undo = 'DELETE FROM session_rejected_proposal WHERE session_id = $1';
    for (const user of [alice, chloe, admin]) assert.equal((await as({ user }, undo, [S])).rowCount, 0);
    assert.equal((await as({ user: bruno }, undo, [S])).rowCount, 1);
  }),
);
await check('initiative archivée : la conclusion ne se demande pas, et l’on ne revient pas sur une écartée (AO43, AO57)', () =>
  inTransaction(async (as) => {
    const archive = (value) => as({ user: alice }, `UPDATE initiative SET archived_at = ${value} WHERE id = $1`, [csInitiativeId]);
    await archive('now()');
    await assert.rejects(askConclusion(as), /row-level security/);
    await archive('NULL');
    await concluded(as);
    await as({ user: bruno }, reject, risk());
    await archive('now()');
    assert.equal((await as({ user: bruno }, 'DELETE FROM session_rejected_proposal WHERE session_id = $1', [S])).rowCount, 0);
  }),
);
await check('auteur devenu lecteur : il lit sa conclusion et efface sa note, sans rien retenir ni écarter (AO43, AO48)', () =>
  inTransaction(async (as) => {
    await concluded(as);
    await as({ user: alice }, `UPDATE initiative_member SET role = 'reader' WHERE initiative_id = $1 AND user_id = $2`, [csInitiativeId, bruno.sub]);
    await assert.rejects(as({ user: bruno }, reject, risk()), /row-level security/);
    await assert.rejects(as({ user: bruno }, retain, [S, 1, csInitiativeId, 'question']), /row-level security/);
    assert.equal((await as({ user: bruno }, 'DELETE FROM session_note WHERE session_id = $1', [S])).rowCount, 1);
    assert.equal((await as({ user: bruno }, `SELECT 1 FROM questioning_turn WHERE id = $1`, [C])).rowCount, 1);
  }),
);
await check('initiative archivée : la note s’efface encore, par son auteur seul ; rien ne s’écarte (AO48, AO57)', () =>
  inTransaction(async (as) => {
    await concluded(as);
    await as({ user: alice }, 'UPDATE initiative SET archived_at = now() WHERE id = $1', [csInitiativeId]);
    await assert.rejects(as({ user: bruno }, reject, risk()), /row-level security/);
    await assert.rejects(as({ user: bruno }, retain, [S, 1, csInitiativeId, 'question']), /row-level security/);
    const erase ='DELETE FROM session_note WHERE session_id = $1';
    for (const user of [alice, chloe, admin]) assert.equal((await as({ user }, erase, [S])).rowCount, 0);
    assert.equal((await as({ user: bruno }, erase, [S])).rowCount, 1);
  }),
);
