// Demandes à l'assistant (carte « assistant », tickets 12 et 13 ; spécification AS1,
// AS3, AS6, AS9, AS40). alice propriétaire, bruno contributeur, chloé lectrice ; admin non membre.
// Aucune demande n'est créée par l'API : le traitement de fond l'enverrait à
// l'instance Hermes. Les créations se font en base, dans des transactions annulées.
import { admin, alice, assert, bruno, call, check, chloe, code, env, pg } from './commun.mjs';

console.log('\nDemandes à l’assistant — barrière 1 : API (guards NestJS)');
export let asInitiativeId;
const requests = () => `/initiatives/${asInitiativeId}/assistant-requests`;
const installed = (await call(alice, 'GET', '/config')).body?.assistant === true;

await check('alice crée l’initiative et invite bruno (contributeur) et chloé (lectrice)', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}AS`, name: 'Assistant' });
  assert.equal(r.status, 201);
  asInitiativeId = r.body.id;
  assert.equal((await call(alice, 'POST', `/initiatives/${asInitiativeId}/members`, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', `/initiatives/${asInitiativeId}/members`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
});

// Pages choisies (ticket 15) : deux pages de l'initiative, une page d'une autre initiative.
let pageA;
let pageB;
let otherPage;
export let asOtherInitiativeId;
await check('alice crée deux pages, et une page dans une autre initiative', async () => {
  const create = async (initiativeId, title) => {
    const r = await call(alice, 'POST', `/initiatives/${initiativeId}/pages`, { title });
    assert.equal(r.status, 201);
    return r.body;
  };
  pageA = await create(asInitiativeId, 'Vision');
  pageB = await create(asInitiativeId, 'Règles');
  asOtherInitiativeId = (await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}AY`, name: 'Autre' })).body.id;
  otherPage = await create(asOtherInitiativeId, 'Ailleurs');
});

// Action à préparer (ticket 16) : une action de l'initiative, une action terminée, une
// question, une action d'une autre initiative.
let action;
let doneAction;
let question;
let otherAction;
await check('alice crée deux actions, dont une terminée, une question, et une action dans l’autre initiative', async () => {
  const newAction = async (initiativeId) => {
    const r = await call(alice, 'POST', `/initiatives/${initiativeId}/actions`, { title: 'Atelier de cadrage', taskId: '4.1' });
    assert.equal(r.status, 201);
    return r.body;
  };
  action = await newAction(asInitiativeId);
  doneAction = await newAction(asInitiativeId);
  const done = await call(alice, 'PATCH', `/initiatives/${asInitiativeId}/actions/${doneAction.id}`, { status: 'done' });
  assert.equal(done.body.status, 'done');
  otherAction = await newAction(asOtherInitiativeId);
  const r = await call(alice, 'POST', `/initiatives/${asInitiativeId}/tickets`, { type: 'question', title: 'Question' });
  assert.equal(r.status, 201);
  question = r.body;
});

// Exigences du brouillon Gherkin (ticket 17) : deux fonctionnelles sans langue, une
// fonctionnelle en anglais (son premier scénario fixe la langue), une non fonctionnelle,
// une fonctionnelle d'une autre initiative.
let functionalA;
let functionalB;
let englishFunctional;
let nonFunctional;
let otherFunctional;
await check('alice crée des exigences de solution, fonctionnelles ou non, en français, en anglais et ailleurs', async () => {
  const needs = new Map();
  const needOf = async (initiativeId) => {
    if (!needs.has(initiativeId)) {
      const r = await call(alice, 'POST', `/initiatives/${initiativeId}/needs`, { title: 'Remboursement', nature: 'problem' });
      assert.equal(r.status, 201);
      needs.set(initiativeId, r.body.id);
    }
    return needs.get(initiativeId);
  };
  const newRequirement = async (initiativeId, subtype) => {
    const r = await call(alice, 'POST', `/initiatives/${initiativeId}/requirements`, {
      title: 'Exigence',
      statement: 'Énoncé.',
      type: 'solution',
      subtype,
      needIds: [await needOf(initiativeId)],
    });
    assert.equal(r.status, 201);
    return r.body;
  };
  functionalA = await newRequirement(asInitiativeId, 'functional');
  functionalB = await newRequirement(asInitiativeId, 'functional');
  englishFunctional = await newRequirement(asInitiativeId, 'functional');
  const scenario = await call(alice, 'POST', `/initiatives/${asInitiativeId}/requirements/${englishFunctional.id}/scenarios`, {
    title: 'Nominal',
    text: 'Given a user',
    language: 'en',
  });
  assert.equal(scenario.status, 201);
  nonFunctional = await newRequirement(asInitiativeId, 'non_functional');
  otherFunctional = await newRequirement(asOtherInitiativeId, 'functional');
});

if (installed) {
  await check('chloé (lectrice) lit ses demandes : 200, liste vide', async () => {
    const r = await call(chloe, 'GET', requests());
    assert.deepEqual([r.status, r.body], [200, []]);
  });
  await check('admin (non-membre) ne lit ni ne pose aucune demande : 404 (AS9, AS40)', async () => {
    assert.equal((await call(admin, 'GET', requests())).status, 404);
    assert.equal((await call(admin, 'POST', requests(), { usage: 'status_review', mode: 'quick', locale: 'fr' })).status, 404);
  });
  await check('annuler une demande inconnue : 404 ; admin (non-membre) : 404 (AS6, AS40)', async () => {
    const unknown = `${requests()}/00000000-0000-4000-8000-000000000000/cancel`;
    assert.equal((await call(chloe, 'POST', unknown)).status, 404);
    assert.equal((await call(admin, 'POST', unknown)).status, 404);
  });
  await check('effacer une demande inconnue : 404 ; effacer toutes ses demandes, sans demande : 204 ; admin (non-membre) : 404 (AS9, AS40)', async () => {
    const unknown = `${requests()}/00000000-0000-4000-8000-000000000000`;
    assert.equal((await call(chloe, 'DELETE', unknown)).status, 404);
    assert.equal((await call(admin, 'DELETE', unknown)).status, 404);
    assert.equal((await call(chloe, 'DELETE', requests())).status, 204);
    assert.equal((await call(admin, 'DELETE', requests())).status, 404);
  });
  await check('pages choisies absentes, en double, inconnues ou d’une autre initiative : 400 (AS10)', async () => {
    const post = (usage, elementIds) => call(chloe, 'POST', requests(), { usage, mode: 'quick', locale: 'fr', elementIds });
    assert.equal((await post('review_page', [])).status, 400);
    assert.equal((await post('review_page', [pageA.id, pageB.id])).status, 400);
    assert.equal((await post('check_traceability', [pageA.id, pageA.id])).status, 400);
    assert.equal((await post('review_page', ['00000000-0000-4000-8000-000000000000'])).status, 400);
    assert.equal((await post('check_traceability', [pageA.id, otherPage.id])).status, 400);
    assert.equal((await post('status_review', [pageA.id])).status, 400);
  });
  await check('« Transmettre l’initiative » décochée hors de Relire une page et de la traçabilité : 400 (AS41)', async () => {
    const r = await call(chloe, 'POST', requests(), { usage: 'status_review', mode: 'quick', locale: 'fr', initiativeSent: false });
    assert.equal(r.status, 400);
  });
  await check('action à préparer absente, en trop, fermée, autre type ou d’une autre initiative : 400 (AS10, AS22)', async () => {
    const post = (elementIds) => call(chloe, 'POST', requests(), { usage: 'prepare_workshop', mode: 'quick', locale: 'fr', elementIds });
    assert.equal((await post([])).status, 400);
    assert.equal((await post([action.id, question.id])).status, 400);
    assert.equal((await post([doneAction.id])).status, 400);
    assert.equal((await post([question.id])).status, 400);
    assert.equal((await post([otherAction.id])).status, 400);
    assert.equal((await post([pageA.id])).status, 400);
  });
  await check('exigences du brouillon Gherkin absentes, en trop, non fonctionnelles, d’une autre initiative ou d’une autre langue : 400 (AS10, AS29b)', async () => {
    const post = (elementIds, locale = 'fr') => call(chloe, 'POST', requests(), { usage: 'draft_gherkin', mode: 'thorough', locale, elementIds });
    assert.equal((await post([])).status, 400);
    assert.equal((await post([functionalA.id, functionalB.id, englishFunctional.id, nonFunctional.id])).status, 400);
    assert.equal((await post([functionalA.id, functionalA.id])).status, 400);
    assert.equal((await post([nonFunctional.id])).status, 400);
    assert.equal((await post([otherFunctional.id])).status, 400);
    assert.equal((await post([pageA.id])).status, 400);
    // Sans langue fixée, une exigence prend la langue de l'auteur : ici le français.
    assert.equal((await post([functionalA.id, englishFunctional.id])).status, 400);
  });
  await check('mode ou langue inconnus : 400', async () => {
    assert.equal((await call(chloe, 'POST', requests(), { usage: 'status_review', mode: 'lent', locale: 'fr' })).status, 400);
    assert.equal((await call(chloe, 'POST', requests(), { usage: 'status_review', mode: 'quick', locale: 'de' })).status, 400);
  });
  await check('question libre sans texte, trop longue, ou question jointe à un autre usage : 400 (AS10, AS11)', async () => {
    const post = (body) => call(chloe, 'POST', requests(), { mode: 'quick', locale: 'fr', ...body });
    assert.equal((await post({ usage: 'free_question' })).status, 400);
    assert.equal((await post({ usage: 'free_question', question: '  ' })).status, 400);
    assert.equal((await post({ usage: 'free_question', question: 'x'.repeat(2001) })).status, 400);
    assert.equal((await post({ usage: 'next_steps', question: 'Une question' })).status, 400);
  });
  await check('question libre : pages jointes en trop, en double ou d’une autre initiative, rangement sur une page sans page : 400 (AS42)', async () => {
    const post = (body) => call(chloe, 'POST', requests(), { usage: 'free_question', question: 'Q ?', mode: 'quick', locale: 'fr', ...body });
    const third = '00000000-0000-4000-8000-000000000000';
    assert.equal((await post({ elementIds: [pageA.id, pageB.id, third] })).status, 400);
    assert.equal((await post({ elementIds: [pageA.id, pageA.id] })).status, 400);
    assert.equal((await post({ elementIds: [otherPage.id] })).status, 400);
    assert.equal((await post({ elementIds: [third] })).status, 400);
    assert.equal((await post({ placedOnPage: true })).status, 400);
    assert.equal((await post({ usage: 'status_review', question: undefined, placedOnPage: true })).status, 400);
  });
} else {
  await check('assistant non installé : aucune route de l’assistant (AS25)', async () => {
    assert.equal((await call(chloe, 'GET', requests())).status, 404);
    assert.equal((await call(chloe, 'POST', requests(), { usage: 'status_review', mode: 'quick', locale: 'fr' })).status, 404);
  });
}
console.log('\nDemandes à l’assistant — barrière 2 : base (RLS PostgreSQL)');

/**
 * Une transaction annulée ; `as(user, query, params, { admin, worker })` joue la
 * requête « en tant que » l'utilisateur, l'administrateur ou le traitement de fond.
 * Une requête refusée est jouée dans un point de sauvegarde, pour continuer.
 */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async (user, query, params = [], { admin: isAdmin = false, worker = false } = {}) => {
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true),
              set_config('app.is_assistant_worker', $3, true)`,
      [user?.sub ?? '', String(isAdmin), String(worker)],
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

const insert = `INSERT INTO assistant_request (id, initiative_id, usage, mode, locale)
  VALUES (gen_random_uuid(), $1, 'status_review', 'quick', 'fr') RETURNING id`;
const rejects = async (promise, pattern) => assert.rejects(promise, pattern);

await check('bruno retiré de l’initiative ne voit plus sa demande ; elle réapparaît à son retour (AS9)', () =>
  inTransaction(async (as) => {
    const id = (await as(bruno, insert, [asInitiativeId])).rows[0].id;
    const visible = async () => (await as(bruno, 'SELECT id FROM assistant_request WHERE id = $1', [id])).rowCount;
    await as(alice, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [asInitiativeId, bruno.sub]);
    assert.equal(await visible(), 0);
    assert.equal((await as(null, 'SELECT id FROM assistant_request WHERE id = $1', [id], { worker: true })).rowCount, 1, 'la demande est gardée');
    await as(alice, `INSERT INTO initiative_member (initiative_id, user_id, role) VALUES ($1, $2, 'contributor')`, [asInitiativeId, bruno.sub]);
    assert.equal(await visible(), 1);
  }),
);
if (installed) {
  await check('signal de changement : l’avis nomme les éléments transmis modifiés ou supprimés depuis la lecture (AS19)', async () => {
    // Demande Répondue enregistrée pour de bon : l'API doit la relire. L'autre initiative
    // est supprimée en fin de section, avec elle.
    const client = new pg.Client({ connectionString: env.DATABASE_URL });
    await client.connect();
    try {
      const elements = JSON.stringify([
        { kind: 'page', key: otherPage.reference, label: otherPage.reference, fingerprint: 'périmée' },
        { kind: 'ticket', key: 'X-TA-999', label: 'X-TA-999', fingerprint: 'x' },
      ]);
      await client.query('BEGIN');
      await client.query(`SELECT set_config('app.user_id', $1, true)`, [alice.sub]);
      const { rows } = await client.query(
        `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, mode, locale)
         VALUES (gen_random_uuid(), $1, 'review_page', ARRAY[$2]::uuid[], 'quick', 'fr') RETURNING id`,
        [asOtherInitiativeId, otherPage.id],
      );
      await client.query(`SELECT set_config('app.is_assistant_worker', 'true', true)`);
      await client.query(
        `UPDATE assistant_request SET status = 'running', read_at = now(), read_elements = $2::jsonb, timeout_minutes = 20,
           hermes_run_id = 'run_signal' WHERE id = $1`,
        [rows[0].id, elements],
      );
      await client.query(`UPDATE assistant_request SET status = 'answered', advice = 'Avis' WHERE id = $1`, [rows[0].id]);
      await client.query('COMMIT');
    } finally {
      await client.end();
    }
    const r = await call(alice, 'GET', `/initiatives/${asOtherInitiativeId}/assistant-requests`);
    assert.equal(r.status, 200);
    const { changes } = r.body[0];
    assert.deepEqual(changes.find((c) => c.element === 'page'), { element: 'page', label: otherPage.reference, change: 'modified' });
    assert.deepEqual(changes.find((c) => c.element === 'ticket'), { element: 'ticket', label: 'X-TA-999', change: 'deleted' });
  });
}
await check('alice archive l’initiative : les membres peuvent encore demander (AS1)', async () => {
  assert.equal((await call(alice, 'PUT', `/initiatives/${asInitiativeId}/archive`)).status, 200);
  if (installed) assert.equal((await call(chloe, 'GET', requests())).status, 200);
});

await check('chloé (lectrice) pose une demande sur l’initiative archivée ; elle seule la voit (AS1, AS9, AS40)', () =>
  inTransaction(async (as) => {
    const { rows } = await as(chloe, insert, [asInitiativeId]);
    const id = rows[0].id;
    const visible = (user, options) => as(user, 'SELECT id FROM assistant_request WHERE id = $1', [id], options);
    assert.equal((await visible(chloe)).rowCount, 1);
    assert.equal((await visible(alice)).rowCount, 0, 'la propriétaire ne voit pas la demande de chloé');
    assert.equal((await visible(bruno)).rowCount, 0, 'un autre membre ne voit pas la demande de chloé');
    assert.equal((await visible(admin, { admin: true })).rowCount, 0, 'l’administrateur ne voit aucune demande');
    assert.equal((await visible(null, { worker: true })).rowCount, 1, 'le traitement de fond lit la file');
  }),
);
await check('position dans la file et demande non terminée : pour l’auteur seul (AS3, AS4, AS40)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    const ahead = async (user, options) =>
      (await as(user, 'SELECT assistant_queue_ahead($1) AS n', [id], options)).rows[0].n;
    assert.equal(typeof (await ahead(chloe)), 'number');
    assert.equal(await ahead(bruno), null, 'un autre membre ne compte pas la demande de chloé');
    assert.equal(await ahead(admin, { admin: true }), null, 'l’administrateur ne compte pas la demande de chloé');
    const unfinished = (user) => as(user, 'SELECT usage, status FROM my_unfinished_assistant_request()');
    assert.deepEqual((await unfinished(chloe)).rows, [{ usage: 'status_review', status: 'pending' }]);
    assert.equal((await unfinished(bruno)).rowCount, 0);
  }),
);
await check('une seule demande non terminée par personne (AS3)', () =>
  inTransaction(async (as) => {
    await as(chloe, insert, [asInitiativeId]);
    await rejects(as(chloe, insert, [asInitiativeId]), /assistant_request_one_unfinished/);
    // Un autre membre garde sa propre demande.
    await as(bruno, insert, [asInitiativeId]);
  }),
);
await check('ni pour un autre, ni hors de l’initiative, ni déjà avancée, ni compte désactivé : refusé (AS40)', () =>
  inTransaction(async (as) => {
    await rejects(
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, author_id, usage, mode, locale)
        VALUES (gen_random_uuid(), $1, $2, 'status_review', 'quick', 'fr')`, [asInitiativeId, bruno.sub]),
      /row-level security/,
    );
    await rejects(as(admin, insert, [asInitiativeId], { admin: true }), /row-level security/);
    await rejects(
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, mode, locale, status)
        VALUES (gen_random_uuid(), $1, 'status_review', 'quick', 'fr', 'running')`, [asInitiativeId]),
      /row-level security|assistant_request_state/,
    );
    await as(admin, 'SELECT admin_set_user_deactivated($1, true)', [chloe.sub], { admin: true });
    await rejects(as(chloe, insert, [asInitiativeId]), /row-level security/);
  }),
);
await check('seule la question libre porte un texte, et toujours (AS10, AS11)', () =>
  inTransaction(async (as) => {
    const ask = (usage, question) =>
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, question, mode, locale)
        VALUES (gen_random_uuid(), $1, $2, $3, 'quick', 'fr')`, [asInitiativeId, usage, question]);
    await rejects(ask('free_question', null), /assistant_request_question_usage/);
    await rejects(ask('next_steps', 'Une question'), /assistant_request_question_usage/);
    await rejects(ask('free_question', 'x'.repeat(2001)), /assistant_request_question/);
    await ask('free_question', 'Qu’est-ce qu’une matrice RACI ?');
  }),
);
await check('pages choisies : nombre selon l’usage, pages distinctes de l’initiative, références écrites par la base et figées (AS10, ticket 15)', () =>
  inTransaction(async (as) => {
    const ask = (usage, elementIds, user = chloe) =>
      as(user, `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, element_references, mode, locale)
        VALUES (gen_random_uuid(), $1, $2, $3::uuid[], '{FAUSSE-REF}', 'quick', 'fr') RETURNING id, element_references`,
        [asInitiativeId, usage, elementIds]);
    await rejects(ask('review_page', []), /assistant_request_element_count/);
    await rejects(ask('review_page', [pageA.id, pageB.id]), /assistant_request_element_count/);
    await rejects(ask('status_review', [pageA.id]), /assistant_request_element_count/);
    await rejects(ask('check_traceability', [pageA.id, pageA.id]), /pages choisies en double/);
    await rejects(ask('check_traceability', [pageA.id, otherPage.id]), /page choisie inconnue/);
    // Deux pages, la page d'origine en premier : références posées par la base, dans cet ordre.
    const { rows } = await ask('check_traceability', [pageB.id, pageA.id]);
    assert.deepEqual(rows[0].element_references, [pageB.reference, pageA.reference]);
    await rejects(
      as(null, `UPDATE assistant_request SET element_references = '{X}' WHERE id = $1`, [rows[0].id], { worker: true }),
      /ne se modifie pas/,
    );
    // Sans élément : aucune référence, quoi qu'envoie l'auteur.
    await as(chloe, `UPDATE assistant_request SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [rows[0].id]);
    assert.deepEqual((await ask('status_review', [])).rows[0].element_references, []);
  }),
);
await check('« Transmettre l’initiative » : transmise par défaut, décochable pour les seuls usages sur une page, figée ensuite (AS41, ticket 22)', () =>
  inTransaction(async (as) => {
    const ask = (usage, elementIds, initiativeSent) =>
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, mode, locale, initiative_sent)
        VALUES (gen_random_uuid(), $1, $2, $3::uuid[], 'quick', 'fr', $4) RETURNING id, initiative_sent`,
        [asInitiativeId, usage, elementIds, initiativeSent]);
    await rejects(ask('status_review', [], false), /assistant_request_initiative_sent/);
    const { rows } = await ask('review_page', [pageA.id], false);
    assert.equal(rows[0].initiative_sent, false);
    // Avec un passage de statut permis : seul le choix est refusé.
    await rejects(
      as(chloe, `UPDATE assistant_request SET initiative_sent = true, status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [rows[0].id]),
      /ne se modifie pas/,
    );
    await as(chloe, `UPDATE assistant_request SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [rows[0].id]);
    const traceability = await ask('check_traceability', [pageA.id, pageB.id], false);
    assert.equal(traceability.rows[0].initiative_sent, false);
    await as(chloe, `UPDATE assistant_request SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [traceability.rows[0].id]);
    // Sans choix : l'initiative est transmise.
    const { rows: byDefault } = await as(chloe, insert.replace('RETURNING id', 'RETURNING initiative_sent'), [asInitiativeId]);
    assert.equal(byDefault[0].initiative_sent, true);
  }),
);
await check('question libre : de zéro à deux pages de l’initiative, initiative décochable, rangement sur une page figé (AS42, ticket 23)', () =>
  inTransaction(async (as) => {
    const ask = (elementIds, initiativeSent, placedOnPage = false) =>
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, question, element_ids, element_references, mode, locale, initiative_sent, placed_on_page)
        VALUES (gen_random_uuid(), $1, 'free_question', 'Q ?', $2::uuid[], '{FAUSSE-REF}', 'quick', 'fr', $3, $4)
        RETURNING id, element_references, placed_on_page`,
        [asInitiativeId, elementIds, initiativeSent, placedOnPage]);
    const cancel = (id) =>
      as(chloe, `UPDATE assistant_request SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [id]);
    await rejects(ask([pageA.id, pageB.id, otherPage.id], false), /assistant_request_element_count|page choisie inconnue/);
    await rejects(ask([pageA.id, pageA.id], false), /pages choisies en double/);
    await rejects(ask([otherPage.id], false), /page choisie inconnue/);
    await rejects(ask([], false, true), /assistant_request_placed_on_page/);
    // Rangement sur une page réservé à la question libre.
    await rejects(
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, mode, locale, placed_on_page)
        VALUES (gen_random_uuid(), $1, 'review_page', $2::uuid[], 'quick', 'fr', true)`, [asInitiativeId, [pageA.id]]),
      /assistant_request_placed_on_page/,
    );
    // Deux pages jointes, depuis la première : références posées par la base, dans cet ordre.
    const { rows } = await ask([pageB.id, pageA.id], false, true);
    assert.deepEqual(rows[0].element_references, [pageB.reference, pageA.reference]);
    assert.equal(rows[0].placed_on_page, true);
    await rejects(
      as(chloe, `UPDATE assistant_request SET placed_on_page = false, status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`, [rows[0].id]),
      /ne se modifie pas/,
    );
    await cancel(rows[0].id);
    // Initiative seule, puis rien de joint.
    await cancel((await ask([], true)).rows[0].id);
    assert.deepEqual((await ask([], false)).rows[0].element_references, []);
  }),
);
await check('action à préparer : une action non fermée de l’initiative, référence écrite par la base (AS10, ticket 16)', () =>
  inTransaction(async (as) => {
    const ask = (elementIds) =>
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, element_references, mode, locale)
        VALUES (gen_random_uuid(), $1, 'prepare_workshop', $2::uuid[], '{FAUSSE-REF}', 'quick', 'fr') RETURNING id, element_references`,
        [asInitiativeId, elementIds]);
    await rejects(ask([]), /assistant_request_element_count/);
    await rejects(ask([action.id, action.id]), /assistant_request_element_count|action non fermée inconnue/);
    await rejects(ask([question.id]), /action non fermée inconnue/);
    await rejects(ask([otherAction.id]), /action non fermée inconnue/);
    await rejects(ask([pageA.id]), /action non fermée inconnue/);
    await rejects(ask([doneAction.id]), /action non fermée inconnue/);
    const { rows } = await ask([action.id]);
    assert.deepEqual(rows[0].element_references, [action.reference]);
  }),
);
await check('brouillon Gherkin : 1 à 3 exigences de solution fonctionnelles de même langue, références écrites par la base (AS10, AS29b, ticket 17)', () =>
  inTransaction(async (as) => {
    const ask = (elementIds, locale = 'fr') =>
      as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, element_references, mode, locale)
        VALUES (gen_random_uuid(), $1, 'draft_gherkin', $2::uuid[], '{FAUSSE-REF}', 'thorough', $3) RETURNING id, element_references`,
        [asInitiativeId, elementIds, locale]);
    await rejects(ask([]), /assistant_request_element_count/);
    await rejects(ask([functionalA.id, functionalB.id, englishFunctional.id, functionalA.id]), /assistant_request_element_count|en double/);
    await rejects(ask([functionalA.id, functionalA.id]), /exigences choisies en double/);
    await rejects(ask([nonFunctional.id]), /exigence de solution fonctionnelle inconnue/);
    await rejects(ask([otherFunctional.id]), /exigence de solution fonctionnelle inconnue/);
    await rejects(ask([pageA.id]), /exigence de solution fonctionnelle inconnue/);
    await rejects(ask([functionalA.id, englishFunctional.id]), /langues différentes/);
    const { rows } = await ask([functionalA.id, functionalB.id]);
    assert.deepEqual(rows[0].element_references, [functionalA.reference, functionalB.reference]);
  }),
);
await check('brouillon Gherkin en anglais : une exigence sans langue suit la langue de l’auteur (décision du 29.11.2026)', () =>
  inTransaction(async (as) => {
    const { rows } = await as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, element_ids, mode, locale)
      VALUES (gen_random_uuid(), $1, 'draft_gherkin', $2::uuid[], 'thorough', 'en') RETURNING element_references`,
      [asInitiativeId, [englishFunctional.id, functionalA.id]]);
    assert.deepEqual(rows[0].element_references, [englishFunctional.reference, functionalA.reference]);
  }),
);
await check('l’auteur ne fait pas avancer sa demande ; le traitement de fond, par les seuls passages permis (AS2)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    const update = (user, set, options) => as(user, `UPDATE assistant_request SET ${set} WHERE id = $1`, [id], options);
    await rejects(update(chloe, `status = 'answered', advice = 'x', read_at = now()`), /row-level security|traitement de fond/);
    await rejects(update(null, `status = 'running'`, { worker: true }), /assistant_request_state/);
    await rejects(update(null, `mode = 'thorough'`, { worker: true }), /ne se modifie pas/);
    await update(null, `status = 'running', read_at = now(), timeout_minutes = 20, hermes_run_id = 'run_x'`, { worker: true });
    await update(null, `status = 'answered', advice = 'Avis'`, { worker: true });
    await rejects(update(null, `status = 'failed', failure_reason = 'timeout', advice = NULL`, { worker: true }), /passage de statut refusé/);
    const { rows } = await as(chloe, 'SELECT status, finished_at FROM assistant_request WHERE id = $1', [id]);
    assert.equal(rows[0].status, 'answered');
    assert.ok(rows[0].finished_at, 'la base pose la date de fin');
  }),
);
const cancelByAuthor = `UPDATE assistant_request SET status = 'cancelled', cancellation_reason = 'byAuthor' WHERE id = $1`;
await check('l’auteur annule sa demande En attente ou En cours, initiative archivée comprise (AS6, AS40)', () =>
  inTransaction(async (as) => {
    const pending = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    assert.equal((await as(chloe, cancelByAuthor, [pending])).rowCount, 1);
    const running = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await as(null, `UPDATE assistant_request SET status = 'running', read_at = now(), timeout_minutes = 20,
      hermes_run_id = 'run_x' WHERE id = $1`, [running], { worker: true });
    assert.equal((await as(chloe, cancelByAuthor, [running])).rowCount, 1);
    const { rows } = await as(chloe, 'SELECT status, cancellation_reason, hermes_run_id, finished_at FROM assistant_request WHERE id = $1', [running]);
    assert.equal(rows[0].status, 'cancelled');
    assert.equal(rows[0].hermes_run_id, 'run_x', 'le travail reste connu pour l’arrêter chez Hermes');
    assert.ok(rows[0].finished_at);
  }),
);
await check('ni un autre membre, ni l’administrateur, ni l’auteur parti n’annulent la demande (AS9, AS40)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    assert.equal((await as(alice, cancelByAuthor, [id])).rowCount, 0, 'la propriétaire');
    assert.equal((await as(bruno, cancelByAuthor, [id])).rowCount, 0, 'un autre membre');
    assert.equal((await as(admin, cancelByAuthor, [id], { admin: true })).rowCount, 0, 'l’administrateur');
    // Initiative archivée : seule chloé peut la quitter (migration 0006).
    const left = await as(chloe, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [asInitiativeId, chloe.sub]);
    assert.equal(left.rowCount, 1, 'chloé quitte l’initiative');
    assert.equal((await as(chloe, cancelByAuthor, [id])).rowCount, 0, 'l’auteur parti');
  }),
);
await check('l’auteur annule « par vous » seulement, sans toucher au travail, et pas une demande terminée (AS2, AS6)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    const update = (set) => as(chloe, `UPDATE assistant_request SET ${set} WHERE id = $1`, [id]);
    await rejects(update(`status = 'cancelled', cancellation_reason = 'accessLost'`), /row-level security/);
    await as(null, `UPDATE assistant_request SET status = 'running', read_at = now(), timeout_minutes = 20,
      hermes_run_id = 'run_x' WHERE id = $1`, [id], { worker: true });
    await rejects(update(`status = 'cancelled', cancellation_reason = 'byAuthor', hermes_run_id = 'run_y'`), /traitement de fond/);
    await as(null, `UPDATE assistant_request SET status = 'answered', advice = 'Avis' WHERE id = $1`, [id], { worker: true });
    await rejects(update(`status = 'cancelled', cancellation_reason = 'byAuthor'`), /passage de statut refusé/);
  }),
);
const erase = 'DELETE FROM assistant_request WHERE id = $1';
await check('l’auteur efface sa demande terminée, initiative archivée comprise ; non terminée, il l’annule d’abord (AS9, AS40)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    assert.equal((await as(chloe, erase, [id])).rowCount, 0, 'En attente : à annuler d’abord');
    await as(null, `UPDATE assistant_request SET status = 'running', read_at = now(), timeout_minutes = 20,
      hermes_run_id = 'run_x' WHERE id = $1`, [id], { worker: true });
    assert.equal((await as(chloe, erase, [id])).rowCount, 0, 'En cours : à annuler d’abord');
    assert.equal((await as(chloe, cancelByAuthor, [id])).rowCount, 1);
    assert.equal((await as(chloe, erase, [id])).rowCount, 1, 'Annulée : effacée');
    // Sans trace : même le traitement de fond, qui compte les chiffres, ne la voit plus (AS34).
    assert.equal((await as(null, 'SELECT id FROM assistant_request WHERE id = $1', [id], { worker: true })).rowCount, 0);
    const answered = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await as(null, `UPDATE assistant_request SET status = 'running', read_at = now(), timeout_minutes = 20,
      hermes_run_id = 'run_y' WHERE id = $1`, [answered], { worker: true });
    await as(null, `UPDATE assistant_request SET status = 'answered', advice = 'Avis' WHERE id = $1`, [answered], { worker: true });
    assert.equal((await as(chloe, erase, [answered])).rowCount, 1, 'Répondue : effacée avec son avis');
  }),
);
await check('ni un autre membre, ni l’administrateur, ni l’auteur parti, ni le traitement de fond n’effacent la demande (AS9, AS40)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    assert.equal((await as(chloe, cancelByAuthor, [id])).rowCount, 1);
    assert.equal((await as(alice, erase, [id])).rowCount, 0, 'la propriétaire');
    assert.equal((await as(bruno, erase, [id])).rowCount, 0, 'un autre membre');
    assert.equal((await as(admin, erase, [id], { admin: true })).rowCount, 0, 'l’administrateur');
    assert.equal((await as(null, erase, [id], { worker: true })).rowCount, 0, 'le traitement de fond');
    const left = await as(chloe, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [asInitiativeId, chloe.sub]);
    assert.equal(left.rowCount, 1, 'chloé quitte l’initiative');
    assert.equal((await as(chloe, erase, [id])).rowCount, 0, 'l’auteur parti');
    assert.equal((await as(null, 'SELECT id FROM assistant_request WHERE id = $1', [id], { worker: true })).rowCount, 1, 'la demande reste');
  }),
);
await check('empreintes du signal de changement : posées par le seul traitement de fond au passage En cours, figées ensuite, jamais pour une question libre (AS11, AS19)', () =>
  inTransaction(async (as) => {
    const elements = `'[{"kind":"ticket","key":"T","label":"T","fingerprint":"a"}]'::jsonb`;
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    const update = (user, set, options) => as(user, `UPDATE assistant_request SET ${set} WHERE id = $1`, [id], options);
    await rejects(update(chloe, `read_elements = ${elements}`), /row-level security|traitement de fond/);
    await update(null, `status = 'running', read_at = now(), read_elements = ${elements}, timeout_minutes = 20, hermes_run_id = 'run_x'`, {
      worker: true,
    });
    await rejects(update(null, `read_elements = '[]'::jsonb`, { worker: true }), /ne se modifie pas/);
    await update(null, `status = 'answered', advice = 'Avis'`, { worker: true });
    const { rows } = await as(chloe, 'SELECT read_elements FROM assistant_request WHERE id = $1', [id]);
    assert.equal(rows[0].read_elements[0].key, 'T');

    const free = (await as(chloe, `INSERT INTO assistant_request (id, initiative_id, usage, question, mode, locale)
      VALUES (gen_random_uuid(), $1, 'free_question', 'Une question', 'quick', 'fr') RETURNING id`, [asInitiativeId])).rows[0].id;
    await rejects(
      as(null, `UPDATE assistant_request SET status = 'running', read_at = now(), read_elements = ${elements}, timeout_minutes = 20,
        hermes_run_id = 'run_y' WHERE id = $1`, [free], { worker: true }),
      /assistant_request_read_elements/,
    );
  }),
);
// Avis non lu (ticket 20, AS23) : l'auteur ouvre la carte, la base date l'ouverture.
const answer = (as, id) =>
  as(null, `UPDATE assistant_request SET status = 'running', read_at = now(), timeout_minutes = 20,
    hermes_run_id = 'run_lu' WHERE id = $1`, [id], { worker: true }).then(() =>
    as(null, `UPDATE assistant_request SET status = 'answered', advice = 'Avis' WHERE id = $1`, [id], { worker: true }));
const openAdvice = `UPDATE assistant_request SET opened_at = now() - interval '1 day' WHERE id = $1`;
const unreadOf = (as, user) =>
  as(user, `SELECT id FROM assistant_request WHERE initiative_id = $1 AND author_id = $2
    AND status IN ('answered', 'failed') AND opened_at IS NULL`, [asInitiativeId, user.sub]);
await check('l’auteur ouvre son avis Répondu ou Échoué, initiative archivée comprise ; la base date l’ouverture, une seule fois (AS23, AS40)', () =>
  inTransaction(async (as) => {
    const answered = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await answer(as, answered);
    assert.deepEqual((await unreadOf(as, chloe)).rows.map((r) => r.id), [answered], 'non lu');
    assert.equal((await as(chloe, openAdvice, [answered])).rowCount, 1);
    const { rows } = await as(chloe, 'SELECT opened_at FROM assistant_request WHERE id = $1', [answered]);
    assert.ok(Date.now() - rows[0].opened_at.getTime() < 3_600_000, 'datée par la base');
    assert.equal((await unreadOf(as, chloe)).rowCount, 0, 'lu');
    await rejects(as(chloe, openAdvice, [answered]), /ouverture d’un avis non lu/);
    await rejects(as(chloe, 'UPDATE assistant_request SET opened_at = NULL WHERE id = $1', [answered]), /ouverture d’un avis non lu/);

    const failed = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await as(null, `UPDATE assistant_request SET status = 'failed', failure_reason = 'unavailable' WHERE id = $1`, [failed], { worker: true });
    assert.equal((await as(chloe, openAdvice, [failed])).rowCount, 1, 'Échouée');
  }),
);
await check('une demande En attente, En cours ou Annulée n’a pas d’avis non lu ; ouvrir ne change rien d’autre (AS2, AS23)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await rejects(as(chloe, openAdvice, [id]), /ouverture d’un avis non lu/);
    assert.equal((await as(chloe, cancelByAuthor, [id])).rowCount, 1);
    await rejects(as(chloe, openAdvice, [id]), /ouverture d’un avis non lu/);
    const answered = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await answer(as, answered);
    await rejects(
      as(chloe, `UPDATE assistant_request SET opened_at = now(), advice = 'Autre' WHERE id = $1`, [answered]),
      /ouverture d’un avis non lu/,
    );
  }),
);
await check('ni un autre membre, ni l’administrateur, ni le traitement de fond, ni l’auteur parti n’ouvrent l’avis ; parti, il ne compte plus (AS9, AS23)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await answer(as, id);
    assert.equal((await as(alice, openAdvice, [id])).rowCount, 0, 'la propriétaire');
    assert.equal((await as(bruno, openAdvice, [id])).rowCount, 0, 'un autre membre');
    assert.equal((await as(admin, openAdvice, [id], { admin: true })).rowCount, 0, 'l’administrateur');
    await rejects(as(null, openAdvice, [id], { worker: true }), /ouverture d’un avis non lu/);
    const left = await as(chloe, 'DELETE FROM initiative_member WHERE initiative_id = $1 AND user_id = $2', [asInitiativeId, chloe.sub]);
    assert.equal(left.rowCount, 1, 'chloé quitte l’initiative');
    assert.equal((await unreadOf(as, chloe)).rowCount, 0, 'initiative quittée : ne compte pas');
    assert.equal((await as(chloe, openAdvice, [id])).rowCount, 0, 'l’auteur parti');
  }),
);
await check('l’initiative supprimée emporte ses demandes (AS9)', () =>
  inTransaction(async (as) => {
    const id = (await as(chloe, insert, [asInitiativeId])).rows[0].id;
    await as(alice, 'DELETE FROM initiative WHERE id = $1', [asInitiativeId]);
    assert.equal((await as(null, 'SELECT id FROM assistant_request WHERE id = $1', [id], { worker: true })).rowCount, 0);
  }),
);

/**
 * Demandes de chloé validées en base, sans passer par l'API, pour que l'API les
 * efface ou l'ouvre : `status` 'cancelled' (jamais En attente hors de la
 * transaction, le traitement de fond ne la prend pas), 'running' (travail Hermes
 * fictif) ou 'answered' (avis non lu).
 */
async function committedRequest(status) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  try {
    await client.query('BEGIN');
    const role = (worker) =>
      client.query(`SELECT set_config('app.user_id', $1, true), set_config('app.is_assistant_worker', $2, true)`, [
        worker ? '' : chloe.sub,
        String(worker),
      ]);
    await role(false);
    const id = (await client.query(insert, [asInitiativeId])).rows[0].id;
    if (status === 'cancelled') {
      await client.query(cancelByAuthor, [id]);
    } else {
      await role(true);
      await client.query(`UPDATE assistant_request SET status = 'running', read_at = now(), timeout_minutes = 20,
        hermes_run_id = 'run_fictif' WHERE id = $1`, [id]);
      if (status === 'answered') await client.query(`UPDATE assistant_request SET status = 'answered', advice = 'Avis' WHERE id = $1`, [id]);
    }
    await client.query('COMMIT');
    return id;
  } finally {
    await client.end();
  }
}

if (installed) {
  await check('API, initiative archivée : l’avis non lu de chloé est dans son compteur seulement ; elle seule l’ouvre, et il n’y est plus (AS23, AS40)', async () => {
    const id = await committedRequest('answered');
    const unread = async (user) => (await call(user, 'GET', '/assistant-requests/unread')).body.unread.find((r) => r.id === id);
    const mine = await unread(chloe);
    assert.equal(mine?.initiative.id, asInitiativeId);
    assert.deepEqual([mine.status, mine.elementExists], ['answered', true]);
    assert.equal(await unread(alice), undefined, 'la propriétaire');
    assert.equal(await unread(admin), undefined, 'l’administrateur');
    assert.equal((await call(alice, 'POST', `${requests()}/${id}/open`)).status, 404, 'la propriétaire');
    assert.equal((await call(bruno, 'POST', `${requests()}/${id}/open`)).status, 404, 'un autre membre');
    assert.equal((await call(admin, 'POST', `${requests()}/${id}/open`)).status, 404, 'l’administrateur');
    assert.equal((await call(chloe, 'POST', `${requests()}/${id}/open`)).status, 204);
    assert.equal((await call(chloe, 'POST', `${requests()}/${id}/open`)).status, 204, 'déjà lu : rien ne change');
    assert.equal(await unread(chloe), undefined, 'lu');
    assert.ok((await call(chloe, 'GET', requests())).body.find((r) => r.id === id).openedAt, 'date d’ouverture');
    assert.equal((await call(chloe, 'POST', `${requests()}/00000000-0000-4000-8000-000000000000/open`)).status, 404, 'inconnue');
    assert.equal((await call(chloe, 'DELETE', `${requests()}/${id}`)).status, 204);
  });
  await check('API, initiative archivée : seule chloé efface sa demande ; alice et bruno reçoivent 404 (AS9, AS40)', async () => {
    const id = await committedRequest('cancelled');
    assert.equal((await call(alice, 'DELETE', `${requests()}/${id}`)).status, 404, 'la propriétaire');
    assert.equal((await call(bruno, 'DELETE', `${requests()}/${id}`)).status, 404, 'un autre membre');
    assert.equal((await call(chloe, 'DELETE', `${requests()}/${id}`)).status, 204);
    assert.ok(!(await call(chloe, 'GET', requests())).body.some((r) => r.id === id), 'effacée');
  });
  await check('API : chloé efface toutes ses demandes de l’initiative, En cours comprise, annulée d’abord (AS9)', async () => {
    // Une seule demande non terminée par personne (AS3) : l'Annulée d'abord.
    const done = await committedRequest('cancelled');
    const running = await committedRequest('running');
    assert.equal((await call(chloe, 'DELETE', requests())).status, 204);
    assert.deepEqual((await call(chloe, 'GET', requests())).body, []);
    // Sans trace, même pour le traitement de fond (AS34).
    await inTransaction(async (as) => {
      const { rowCount } = await as(null, 'SELECT id FROM assistant_request WHERE id = ANY($1::uuid[])', [[running, done]], { worker: true });
      assert.equal(rowCount, 0);
    });
  });
}
