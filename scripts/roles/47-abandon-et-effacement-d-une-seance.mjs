// Séance de questionnement : abandon, échec, droits perdus et effacement (carte
// « assistant qui oriente le BA », ticket 20 ; spécification AO32, AO41 à AO43, AO45,
// AO48, AO57). alice propriétaire, bruno contributeur, chloé lectrice ; admin non
// membre. Rien n'est posé à Ollama : ce que ferait le traitement de fond est écrit ici.
import { admin, alice, assert, bruno, call, check, chloe, code, inOwnerTransaction, inRolledBackTransaction } from './commun.mjs';

console.log('\nAbandon et effacement d’une séance — barrière 1 : API (guards NestJS)');
export let abInitiativeId;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;
const path = (resource) => `/initiatives/${abInitiativeId}/${resource}`;
const session = (suffix = '') => path(`questioning-session${suffix}`);
const archive = async (archived) =>
  assert.equal((await call(alice, archived ? 'PUT' : 'DELETE', `/initiatives/${abInitiativeId}/archive`)).status, 200);
const setBrunoRole = async (role) => assert.equal((await call(alice, 'PATCH', path(`members/${bruno.sub}`), { role })).status, 204);

const proposals = [
  { kind: 'question', title: 'Quels délais ?', text: 'T', justification: 'J', stakeholderIds: [] },
  { kind: 'risk', title: 'Amende', text: 'T', justification: 'J', probability: 'low', impact: 'high' },
];
const AS_WORKER = [`SELECT set_config('app.is_assistant_worker', 'true', true)`, []];
const RUN = `UPDATE questioning_turn SET status = 'running', read_at = now(), timeout_minutes = 20, guide_version = 'test-20'
  WHERE author_id = $1 AND initiative_id = $2 AND status = 'pending'`;
/** Le tour en file se termine comme l'écrirait le traitement de fond ; `outcome` : la fin de l'instruction SET. */
const finishPending = (outcome) =>
  inOwnerTransaction(AS_WORKER, [RUN, [bruno.sub, abInitiativeId]], [
    `UPDATE questioning_turn SET ${outcome} WHERE author_id = $1 AND initiative_id = $2 AND status = 'running'`,
    [bruno.sub, abInitiativeId],
  ]);
const answerPending = () => finishPending(`status = 'answered', questions = '["Qui décide ?"]'`);
const failPending = () => finishPending(`status = 'failed', failure_reason = 'timeout'`);
/** Lignes laissées en base pour cette séance, vues par le compte propriétaire. */
const leftovers = async (id) => {
  const { rows } = await inOwnerTransaction([
    `SELECT (SELECT count(*) FROM questioning_session WHERE id = $1) + (SELECT count(*) FROM questioning_turn WHERE session_id = $1)
          + (SELECT count(*) FROM session_note WHERE session_id = $1) + (SELECT count(*) FROM session_rejected_proposal WHERE session_id = $1)
          + (SELECT count(*) FROM session_retained_proposal WHERE session_id = $1) AS n`,
    [id],
  ]);
  return Number(rows[0].n);
};

await check('alice crée l’initiative, bruno contributeur, chloé lectrice', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}AB`, name: 'Abandon' });
  assert.equal(r.status, 201);
  abInitiativeId = r.body.id;
  assert.equal((await call(alice, 'POST', path('members'), { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', path('members'), { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
});

if (offered) {
  let id;
  const start = async () => {
    const r = await call(bruno, 'POST', session(), { theme: 3, locale: 'fr' });
    assert.equal(r.status, 201, JSON.stringify(r.body));
    id = r.body.session.id;
  };
  const read = async (user = bruno) => (await call(user, 'GET', session(`/${id}`))).body?.session ?? null;
  const act = (user, action) => call(user, 'POST', session(`/${id}/${action}`), { locale: 'fr' });
  const erase = (user) => call(user, 'DELETE', session(`/${id}`));
  const turns = async () => (await read()).turns.map((t) => [t.number, t.kind, t.status]);

  await check('un tour échoué se renvoie, avec le même numéro ; ni par un autre, ni deux fois (AO42)', async () => {
    await start();
    assert.equal((await act(bruno, 'resend')).body.refusal, 'notCurrentTurn', 'en file, rien à renvoyer');
    await failPending();
    assert.equal((await act(alice, 'resend')).status, 404);
    assert.equal((await act(chloe, 'resend')).status, 403);
    assert.equal((await act(admin, 'resend')).status, 404);
    const r = await act(bruno, 'resend');
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual(await turns(), [[1, 'turn', 'failed'], [1, 'turn', 'pending']]);
    assert.equal((await act(bruno, 'resend')).body.refusal, 'notCurrentTurn');
  });
  await check('la conclusion échouée se redemande, les réponses restant gardées (AO42)', async () => {
    await answerPending();
    assert.equal((await act(bruno, 'resend')).body.refusal, 'notCurrentTurn', 'tour prêt');
    const asked = await call(bruno, 'POST', session(`/${id}/conclusion`), { turn: 1, answers: ['La direction'], locale: 'fr' });
    assert.equal(asked.status, 201, JSON.stringify(asked.body));
    await failPending();
    assert.equal((await act(bruno, 'resend')).status, 201);
    assert.deepEqual((await turns()).slice(1), [[1, 'turn', 'answered'], [2, 'conclusion', 'failed'], [2, 'conclusion', 'pending']]);
    assert.deepEqual((await read()).turns[1].answers, ['La direction']);
  });
  await check('une demande non terminée ailleurs refuse « Renvoyer » (AO40)', async () => {
    await failPending();
    const asked = await call(bruno, 'POST', path('assistant-requests'), { usage: 'status_review', mode: 'quick', locale: 'fr' });
    assert.equal(asked.status, 201, JSON.stringify(asked.body));
    assert.equal((await act(bruno, 'resend')).body.refusal, 'unfinished');
    assert.equal((await call(bruno, 'DELETE', path(`assistant-requests/${asked.body.id}`))).status, 204);
    assert.equal((await act(bruno, 'resend')).status, 201);
  });
  await check('après un tour échoué, bruno conclut sur les réponses déjà données ; la conclusion prend sa place (AO36, AO42)', async () => {
    assert.equal((await erase(bruno)).status, 204);
    await start();
    await answerPending();
    const answered = await call(bruno, 'POST', session(`/${id}/answers`), { turn: 1, answers: ['La direction'], locale: 'fr' });
    assert.equal(answered.status, 201, JSON.stringify(answered.body));
    const conclude = (user) => call(user, 'POST', session(`/${id}/resend`), { locale: 'fr', conclude: true });
    assert.equal((await conclude(bruno)).body.refusal, 'notCurrentTurn', 'tour en file');
    await failPending();
    for (const [user, status] of [[alice, 404], [chloe, 403], [admin, 404]]) assert.equal((await conclude(user)).status, status);
    const r = await conclude(bruno);
    assert.equal(r.status, 201, JSON.stringify(r.body));
    assert.deepEqual(await turns(), [[1, 'turn', 'answered'], [2, 'turn', 'failed'], [2, 'conclusion', 'pending']]);
    assert.deepEqual((await read()).turns[0].answers, ['La direction']);
  });
  await check('dès le premier tour échoué, sans aucune réponse, bruno peut conclure (AO36)', async () => {
    assert.equal((await erase(bruno)).status, 204);
    await start();
    await failPending();
    assert.equal((await call(bruno, 'POST', session(`/${id}/resend`), { locale: 'fr', conclude: true })).status, 201);
    assert.deepEqual(await turns(), [[1, 'turn', 'failed'], [1, 'conclusion', 'pending']]);
  });
  await check('bruno abandonne : tour en file annulé, séance lisible sans conclusion, demandes libérées ; personne d’autre (AO41)', async () => {
    for (const user of [alice, chloe, admin]) assert.equal((await act(user, 'abandon')).status, 404);
    assert.equal((await act(bruno, 'abandon')).status, 204);
    const seen = await read();
    assert.deepEqual([seen.status, seen.conclusion, seen.turns.at(-1).status, seen.turns.at(-1).cancellationReason], ['abandoned', null, 'cancelled', 'byAuthor']);
    assert.equal((await call(bruno, 'GET', session())).body.session, null);
    assert.equal((await act(bruno, 'resend')).status, 404, 'plus aucun tour');
    assert.equal((await act(bruno, 'abandon')).status, 204, 'déjà abandonnée : sans effet');
    const list = async (user) => (await call(user, 'GET', session('/ended'))).body;
    assert.deepEqual((await list(bruno)).map((s) => [s.id, s.theme, s.status]), [[id, 3, 'abandoned']]);
    for (const user of [alice, chloe]) assert.deepEqual(await list(user), []);
  });
  await check('initiative archivée : lecture, abandon et effacement seulement ; désarchivée, la séance reprend (AO43)', async () => {
    const abandoned = id;
    await start();
    await failPending();
    await archive(true);
    assert.deepEqual([(await read()).status, (await read()).writable], ['open', false]);
    assert.equal((await act(bruno, 'resend')).status, 403);
    assert.equal((await call(bruno, 'DELETE', session(`/${abandoned}`))).status, 204);
    assert.equal(await leftovers(abandoned), 0);
    await archive(false);
    assert.equal((await act(bruno, 'resend')).status, 201);
    await archive(true);
    assert.equal((await act(bruno, 'abandon')).status, 204);
    await archive(false);
    assert.equal((await read()).status, 'abandoned');
  });
  await check('devenu lecteur : lecture et abandon, plus de tour ; redevenu contributeur, il reprend (AO43)', async () => {
    await start();
    await finishPending(`status = 'cancelled', cancellation_reason = 'accessLost'`);
    await setBrunoRole('reader');
    assert.deepEqual([(await read()).status, (await read()).writable], ['open', false]);
    assert.equal((await act(bruno, 'resend')).status, 403);
    await setBrunoRole('contributor');
    assert.equal((await act(bruno, 'resend')).status, 201, 'un tour annulé faute de droits se renvoie');
    await setBrunoRole('reader');
    assert.equal((await act(bruno, 'abandon')).status, 204);
    await setBrunoRole('contributor');
  });
  await check('devenu lecteur, il efface sa séance, même avec un tour en file (AO43, AO45)', async () => {
    const abandoned = id;
    await start();
    await setBrunoRole('reader');
    assert.equal((await erase(bruno)).status, 204);
    assert.equal(await leftovers(id), 0);
    await setBrunoRole('contributor');
    id = abandoned;
  });
  await check('parti, il ne voit plus rien ; de retour, sa séance réapparaît (AO43, AO45)', async () => {
    assert.equal((await call(alice, 'DELETE', path(`members/${bruno.sub}`))).status, 204);
    assert.equal((await call(bruno, 'GET', session(`/${id}`))).status, 404);
    assert.equal((await erase(bruno)).status, 404);
    assert.equal((await call(alice, 'POST', path('members'), { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
    assert.equal((await read()).status, 'abandoned');
  });
  await check('effacer une séance dont un tour attend : annulé puis effacé, sans trace ; personne d’autre (AO45)', async () => {
    await start();
    for (const user of [alice, chloe, admin]) assert.equal((await erase(user)).status, 404);
    assert.equal((await erase(bruno)).status, 204);
    assert.equal(await read(), null);
    assert.equal(await leftovers(id), 0);
    assert.equal((await erase(bruno)).status, 404);
  });
  await check('effacer une séance conclue : conclusion, note et écartées partent, l’élément retenu reste (AO32, AO45, AO48)', async () => {
    await start();
    await answerPending();
    await call(bruno, 'POST', session(`/${id}/conclusion`), { turn: 1, answers: [''], locale: 'fr' });
    await inOwnerTransaction(
      AS_WORKER,
      [RUN, [bruno.sub, abInitiativeId]],
      [`UPDATE questioning_turn SET status = 'answered', synthesis = 'Synthèse', proposals = $2 WHERE session_id = $1 AND status = 'running'`, [id, JSON.stringify(proposals)]],
      [`UPDATE questioning_session SET status = 'concluded' WHERE id = $1`, [id]],
      [`INSERT INTO session_note (session_id, initiative_id, author_id, text) VALUES ($1, $2, $3, 'Note')`, [id, abInitiativeId, bruno.sub]],
    );
    assert.equal((await act(bruno, 'abandon')).status, 204, 'conclue : sans effet');
    assert.equal((await read()).status, 'concluded');
    const kept = await call(bruno, 'POST', path('tickets'), { type: 'question', title: 'Quels délais ?', proposal: { sessionId: id, index: 0 } });
    assert.equal(kept.status, 201, JSON.stringify(kept.body));
    assert.equal((await call(bruno, 'PUT', session(`/${id}/proposals/1/rejection`))).status, 204);
    assert.equal((await erase(bruno)).status, 204);
    assert.equal(await leftovers(id), 0);
    const { rowCount } = await inOwnerTransaction([`SELECT 1 FROM ticket WHERE id = $1 AND assistant_guide_version = 'test-20'`, [kept.body.id]]);
    assert.equal(rowCount, 1);
    const late = await call(bruno, 'POST', path('tickets'), { type: 'risk', title: 'Amende', proposal: { sessionId: id, index: 1 } });
    assert.deepEqual([late.status, late.body.refusal], [400, 'proposalSessionErased']);
  });
} else {
  await check('sans assistant ou sans adresse d’Ollama, les routes n’existent pas (AO4)', async () => {
    const id = '00000000-0000-4000-8000-000000000001';
    assert.equal((await call(bruno, 'GET', session('/ended'))).status, 404);
    assert.equal((await call(bruno, 'POST', session(`/${id}/resend`), { locale: 'fr' })).status, 404);
    assert.equal((await call(bruno, 'POST', session(`/${id}/abandon`))).status, 404);
    assert.equal((await call(bruno, 'DELETE', session(`/${id}`))).status, 404);
  });
}

console.log('\nAbandon et effacement d’une séance — barrière 2 : base (RLS PostgreSQL)');

const S = '00000000-0000-4000-8000-000000002001';
const T = '00000000-0000-4000-8000-000000002011';

/** Une transaction annulée, avec une séance de bruno dont le premier tour est en file. `as(qui, requête, paramètres)`. */
const inTransaction = (steps) =>
  inRolledBackTransaction(async (as) => {
    await as(bruno, 'INSERT INTO questioning_session (id, initiative_id, author_id, theme) VALUES ($1, $2, $3, 4)', [S, abInitiativeId, bruno.sub]);
    await as(bruno, `INSERT INTO questioning_turn (id, session_id, initiative_id, author_id, number, locale) VALUES ($1, $2, $3, $4, 1, 'fr')`, [
      T, S, abInitiativeId, bruno.sub,
    ]);
    await steps(as);
  }, (user) => ({ user, isAdmin: user === admin, worker: user === null }));
const cancelTurn = `UPDATE questioning_turn SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`;
const abandonSession = `UPDATE questioning_session SET status = 'abandoned' WHERE id = $1`;
const eraseSession = 'DELETE FROM questioning_session WHERE id = $1';

await check('un tour non terminé est d’abord annulé : ni abandon ni effacement avant (AO41, AO45)', () =>
  inTransaction(async (as) => {
    await assert.rejects(as(bruno, abandonSession, [S]), /row-level security/);
    assert.equal((await as(bruno, eraseSession, [S])).rowCount, 0);
    assert.equal((await as(bruno, cancelTurn, [T])).rowCount, 1);
    assert.equal((await as(bruno, abandonSession, [S])).rowCount, 1);
    const { rows } = await as(bruno, 'SELECT status, ended_at IS NOT NULL AS ended FROM questioning_session WHERE id = $1', [S]);
    assert.deepEqual(rows, [{ status: 'abandoned', ended: true }]);
    assert.equal((await as(bruno, eraseSession, [S])).rowCount, 1);
    assert.equal((await as(null, 'SELECT 1 FROM questioning_turn WHERE id = $1', [T])).rowCount, 0);
  }),
);
await check('ni un autre membre, ni l’administrateur n’annulent, n’abandonnent ou n’effacent (AO33, AO57)', () =>
  inTransaction(async (as) => {
    for (const user of [alice, chloe, admin]) assert.equal((await as(user, cancelTurn, [T])).rowCount, 0);
    await as(bruno, cancelTurn, [T]);
    for (const user of [alice, chloe, admin]) {
      assert.equal((await as(user, abandonSession, [S])).rowCount, 0);
      assert.equal((await as(user, eraseSession, [S])).rowCount, 0);
    }
  }),
);
await check('l’auteur ne fait qu’annuler son tour, et n’abandonne que vers « abandonnée » (AO41)', () =>
  inTransaction(async (as) => {
    const forged = [
      `UPDATE questioning_turn SET status = 'failed', failure_reason = 'timeout' WHERE id = $1`,
      `UPDATE questioning_turn SET status = 'cancelled', cancellation_reason = 'accessLost' WHERE id = $1`,
      `UPDATE questioning_turn SET status = 'cancelled', cancellation_reason = 'byAuthor', guide_version = 'x' WHERE id = $1`,
    ];
    for (const query of forged) await assert.rejects(as(bruno, query, [T]), /seul le traitement de fond/);
    await as(bruno, cancelTurn, [T]);
    await assert.rejects(as(bruno, `UPDATE questioning_session SET status = 'concluded' WHERE id = $1`, [S]), /row-level security/);
    await assert.rejects(as(bruno, `UPDATE questioning_session SET status = 'abandoned', theme = 5 WHERE id = $1`, [S]), /ne change que de statut/);
    await as(bruno, abandonSession, [S]);
    assert.equal((await as(bruno, `UPDATE questioning_session SET status = 'open' WHERE id = $1`, [S])).rowCount, 0);
    assert.equal((await as(null, `UPDATE questioning_session SET status = 'concluded' WHERE id = $1`, [S])).rowCount, 0);
  }),
);
await check('devenu lecteur sur une initiative archivée, l’auteur efface sa séance (AO43, AO45)', () =>
  inTransaction(async (as) => {
    await as(alice, `UPDATE initiative_member SET role = 'reader' WHERE initiative_id = $1 AND user_id = $2`, [abInitiativeId, bruno.sub]);
    await as(alice, 'UPDATE initiative SET archived_at = now() WHERE id = $1', [abInitiativeId]);
    await as(bruno, cancelTurn, [T]);
    assert.equal((await as(bruno, eraseSession, [S])).rowCount, 1);
  }),
);
await check('devenu lecteur sur une initiative archivée : lecture et abandon ; parti : rien (AO43)', () =>
  inTransaction(async (as) => {
    await as(alice, `UPDATE initiative_member SET role = 'reader' WHERE initiative_id = $1 AND user_id = $2`, [abInitiativeId, bruno.sub]);
    await as(alice, 'UPDATE initiative SET archived_at = now() WHERE id = $1', [abInitiativeId]);
    assert.equal((await as(bruno, 'SELECT 1 FROM questioning_turn WHERE id = $1', [T])).rowCount, 1);
    assert.equal((await as(bruno, cancelTurn, [T])).rowCount, 1);
    assert.equal((await as(bruno, abandonSession, [S])).rowCount, 1);
    await as(alice, 'UPDATE initiative SET archived_at = NULL WHERE id = $1', [abInitiativeId]);
    await as(alice, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [abInitiativeId, bruno.sub]);
    for (const table of ['questioning_session WHERE id', 'questioning_turn WHERE session_id']) {
      assert.equal((await as(bruno, `SELECT 1 FROM ${table} = $1`, [S])).rowCount, 0);
    }
    assert.equal((await as(bruno, eraseSession, [S])).rowCount, 0);
  }),
);
