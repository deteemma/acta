// Écarter une proposition de l'avis d'orientation (carte « assistant qui oriente
// le BA », ticket 17 ; spécification AO8, AO28 à AO31, AO57, AO58). alice
// propriétaire, bruno contributeur, chloé lectrice ; admin non membre. L'avis du
// test est écrit par le compte propriétaire de la base, sans Ollama. Les routes
// de l'avis n'existent qu'avec une adresse d'Ollama (AO4) : sans elle, seules la
// création depuis une proposition écartée et la base sont vérifiées.
import { admin, alice, assert, bruno, call, check, chloe, code, env, inOwnerTransaction, pg } from './commun.mjs';

console.log('\nÉcarter une proposition — barrière 1 : API (guards NestJS)');
export let epInitiativeId;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;
const path = (resource) => `/initiatives/${epInitiativeId}/${resource}`;

const proposals = [
  { kind: 'risk', title: 'Amende', text: 'T', justification: 'J', probability: 'low', impact: 'high' },
  { kind: 'question', title: 'Quels délais ?', text: 'T', justification: 'J', stakeholderIds: [] },
  { kind: 'action', title: 'Atelier', text: 'T', justification: 'J', taskId: '4.1', techniqueId: null },
];
let adviceId;
const rejection = (index, advice = adviceId) => path(`orientation-advice/${advice}/proposals/${index}/rejection`);
const advice = async (user = chloe) => (await call(user, 'GET', path('orientation-advice'))).body.advice;

await check('alice crée l’initiative, bruno contributeur, chloé lectrice, et un avis à trois propositions', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}EP`, name: 'Écarter' });
  assert.equal(r.status, 201);
  epInitiativeId = r.body.id;
  assert.equal((await call(alice, 'POST', path('members'), { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', path('members'), { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
  const inserted = await inOwnerTransaction([
    `INSERT INTO orientation_advice
       (initiative_id, read_at, locale, guide_version, situation, theme, theme_reason, to_do, proposals, read_elements)
     VALUES ($1, now(), 'fr', 'test-17', 'Situation', 2, 'Raison', '[]', $2, '[]') RETURNING id`,
    [epInitiativeId, JSON.stringify(proposals)],
  ]);
  adviceId = inserted.rows[0].id;
});

if (offered) {
  await check('chloé (lectrice) n’écarte rien : 403 ; admin non membre : 404 (AO29)', async () => {
    assert.equal((await call(chloe, 'PUT', rejection(0))).status, 403);
    assert.equal((await call(admin, 'PUT', rejection(0))).status, 404);
  });
  await check('bruno écarte le Risque : la marque, visible de tous les membres, sans changement de l’initiative (AO8, AO28)', async () => {
    const before = (await advice()).changed;
    assert.equal((await call(bruno, 'PUT', rejection(0))).status, 204);
    assert.equal((await call(bruno, 'PUT', rejection(0))).status, 204, 'déjà écartée : rien ne change');
    const seen = await advice();
    assert.deepEqual(
      seen.rejected.map((r) => [r.index, r.rejectedBy.userId]),
      [[0, bruno.sub]],
    );
    assert.ok(Date.parse(seen.rejected[0].rejectedAt) > 0);
    assert.equal(seen.changed, before, 'écarter n’est pas un changement');
  });
  await check('une proposition écartée ne se retient pas ; une proposition retenue ne s’écarte pas : 409', async () => {
    const r = await call(bruno, 'POST', path('tickets'), { type: 'risk', title: 'Amende', proposal: { adviceId, index: 0 } });
    assert.deepEqual([r.status, r.body.refusal], [409, 'proposalRejected']);
    const q = await call(bruno, 'POST', path('tickets'), { type: 'question', title: 'Quels délais ?', proposal: { adviceId, index: 1 } });
    assert.equal(q.status, 201);
    const again = await call(alice, 'PUT', rejection(1));
    assert.deepEqual([again.status, again.body.refusal], [409, 'proposalAlreadyRetained']);
  });
  await check('position ou avis inconnus : 400', async () => {
    assert.deepEqual((await call(bruno, 'PUT', rejection(9))).body.refusal, 'proposalNotOffered');
    assert.equal((await call(bruno, 'PUT', rejection(0, '00000000-0000-4000-8000-000000000000'))).status, 400);
  });
  await check('alice revient sur le choix de bruno : la marque disparaît, puis bruno écarte de nouveau (AO28, AO31)', async () => {
    assert.equal((await call(chloe, 'DELETE', rejection(0))).status, 403);
    assert.equal((await call(alice, 'DELETE', rejection(0))).status, 204);
    assert.deepEqual((await advice()).rejected, []);
    assert.equal((await call(bruno, 'PUT', rejection(0))).status, 204);
  });
  await check('initiative archivée : ni écarter ni revenir sur ce choix (AO29)', async () => {
    assert.equal((await call(alice, 'PUT', `/initiatives/${epInitiativeId}/archive`)).status, 200);
    assert.equal((await call(alice, 'PUT', rejection(2))).status, 403);
    assert.equal((await call(alice, 'DELETE', rejection(0))).status, 403);
    assert.equal((await advice()).rejected.length, 1, 'la marque reste lisible');
    assert.equal((await call(alice, 'DELETE', `/initiatives/${epInitiativeId}/archive`)).status, 200);
  });
  await check('avis remplacé : les marques disparaissent de l’écran, la liste des écartées reste (AO30, AO31)', async () => {
    const old = adviceId;
    await inOwnerTransaction([`UPDATE orientation_advice SET id = gen_random_uuid() WHERE initiative_id = $1`, [epInitiativeId]]);
    adviceId = (await inOwnerTransaction([`SELECT id FROM orientation_advice WHERE initiative_id = $1`, [epInitiativeId]])).rows[0].id;
    assert.deepEqual((await advice()).rejected, []);
    const { rows } = await inOwnerTransaction([`SELECT kind, title FROM orientation_rejected_proposal WHERE initiative_id = $1`, [epInitiativeId]]);
    assert.deepEqual(rows, [{ kind: 'risk', title: 'Amende' }]);
    // L'ancien avis n'est plus visible : on ne revient plus sur ce choix.
    assert.equal((await call(alice, 'DELETE', rejection(0, old))).status, 400);
  });
  await check('écartée de nouveau dans l’avis suivant, puis revenir sur ce choix : retirée de toute la liste (AO31)', async () => {
    assert.equal((await call(bruno, 'PUT', rejection(0))).status, 204);
    const count = async () =>
      (await inOwnerTransaction([`SELECT count(*)::int AS n FROM orientation_rejected_proposal WHERE initiative_id = $1`, [epInitiativeId]])).rows[0].n;
    assert.equal(await count(), 2);
    assert.equal((await call(alice, 'DELETE', rejection(0))).status, 204);
    assert.equal(await count(), 0);
  });
} else {
  await check('une proposition écartée ne se retient pas : 409 (AO28)', async () => {
    await inOwnerTransaction([
      `INSERT INTO orientation_rejected_proposal (advice_id, proposal_index, initiative_id, kind, title, guide_version, rejected_by)
       VALUES ($1, 0, $2, 'risk', 'Amende', 'test-17', $3)`,
      [adviceId, epInitiativeId, bruno.sub],
    ]);
    const r = await call(bruno, 'POST', path('tickets'), { type: 'risk', title: 'Amende', proposal: { adviceId, index: 0 } });
    assert.deepEqual([r.status, r.body.refusal], [409, 'proposalRejected']);
    await inOwnerTransaction([`DELETE FROM orientation_rejected_proposal WHERE initiative_id = $1`, [epInitiativeId]]);
  });
}

console.log('\nÉcarter une proposition — barrière 2 : base (RLS PostgreSQL)');

/**
 * Une transaction annulée ; `as(user, query, params)` joue la requête comme cet
 * utilisateur (admin : l'administrateur ; null : le traitement de fond, lecteur
 * de l'initiative lue pour l'avis).
 */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async (user, query, params = []) => {
    await client.query(
      `SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true), set_config('app.orientation_initiative_id', $3, true)`,
      [user?.sub ?? '', String(user === admin), user ? '' : epInitiativeId],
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
const reject = `INSERT INTO orientation_rejected_proposal (advice_id, proposal_index, initiative_id, kind, title, guide_version)
  VALUES ($1, $2, $3, $4, $5, 'test-17')`;
const risk = () => [adviceId, 0, epInitiativeId, 'risk', 'Amende'];
const rejected = 'SELECT kind, title FROM orientation_rejected_proposal WHERE initiative_id = $1';

await check('écarter : propriétaire ou contributeur, une proposition de l’avis en vigueur, telle qu’elle est (AO28, AO57)', () =>
  inTransaction(async (as) => {
    await assert.rejects(as(chloe, reject, risk()), /row-level security/);
    await assert.rejects(as(admin, reject, risk()), /row-level security/);
    await assert.rejects(as(bruno, reject, ['00000000-0000-4000-8000-000000000000', 0, epInitiativeId, 'risk', 'Amende']), /row-level security/);
    await assert.rejects(as(bruno, reject, [adviceId, 0, epInitiativeId, 'risk', 'Autre titre']), /row-level security/);
    await assert.rejects(as(bruno, reject, [adviceId, 0, epInitiativeId, 'action', 'Amende']), /row-level security/);
    await as(bruno, reject, risk());
    await assert.rejects(as(alice, reject, risk()), /duplicate key/);
  }),
);
await check('ce qui est écarté : lu par les membres et par le traitement de fond, jamais par l’administrateur non membre (AO13, AO31)', () =>
  inTransaction(async (as) => {
    await as(bruno, reject, risk());
    for (const user of [alice, bruno, chloe, null]) assert.deepEqual((await as(user, rejected, [epInitiativeId])).rows, [{ kind: 'risk', title: 'Amende' }]);
    assert.equal((await as(admin, rejected, [epInitiativeId])).rowCount, 0);
  }),
);
await check('écartée : ne se retient pas en base ; retenue : ne s’écarte pas (AO28)', () =>
  inTransaction(async (as) => {
    await as(bruno, reject, risk());
    await assert.rejects(
      as(bruno, `INSERT INTO orientation_retained_proposal (advice_id, proposal_index, initiative_id, kind, guide_version, element_id)
        VALUES ($1, 0, $2, 'risk', 'test-17', gen_random_uuid())`, [adviceId, epInitiativeId]),
      /row-level security/,
    );
    await as(bruno, `INSERT INTO orientation_retained_proposal (advice_id, proposal_index, initiative_id, kind, guide_version, element_id)
      VALUES ($1, 2, $2, 'action', 'test-17', gen_random_uuid())`, [adviceId, epInitiativeId]);
    await assert.rejects(as(bruno, reject, [adviceId, 2, epInitiativeId, 'action', 'Atelier']), /row-level security/);
  }),
);
await check('revenir sur ce choix : propriétaire ou contributeur, initiative non archivée ; personne ne modifie (AO28, AO31)', () =>
  inTransaction(async (as) => {
    await as(bruno, reject, risk());
    const undo = 'DELETE FROM orientation_rejected_proposal WHERE initiative_id = $1';
    assert.equal((await as(chloe, undo, [epInitiativeId])).rowCount, 0);
    assert.equal((await as(admin, undo, [epInitiativeId])).rowCount, 0);
    assert.equal((await as(alice, `UPDATE orientation_rejected_proposal SET title = 'x' WHERE initiative_id = $1`, [epInitiativeId])).rowCount, 0);
    await as(alice, `UPDATE initiative SET archived_at = now() WHERE id = $1`, [epInitiativeId]);
    assert.equal((await as(alice, undo, [epInitiativeId])).rowCount, 0, 'initiative archivée');
    await as(alice, `UPDATE initiative SET archived_at = NULL WHERE id = $1`, [epInitiativeId]);
    assert.equal((await as(alice, undo, [epInitiativeId])).rowCount, 1);
  }),
);
await check('écartée dans un avis remplacé : dans la liste ; retirée par un propriétaire ou contributeur seulement (AO30, AO31)', async () => {
  await inOwnerTransaction([
    `INSERT INTO orientation_rejected_proposal (advice_id, proposal_index, initiative_id, kind, title, guide_version, rejected_by)
     VALUES (gen_random_uuid(), 0, $1, 'risk', 'Ancienne', 'test-17', $2)`,
    [epInitiativeId, bruno.sub],
  ]);
  await inTransaction(async (as) => {
    assert.equal((await as(null, rejected, [epInitiativeId])).rowCount, 1);
    assert.equal((await as(chloe, 'DELETE FROM orientation_rejected_proposal WHERE initiative_id = $1', [epInitiativeId])).rowCount, 0);
    assert.equal((await as(bruno, 'DELETE FROM orientation_rejected_proposal WHERE initiative_id = $1', [epInitiativeId])).rowCount, 1);
  });
  await inOwnerTransaction([`DELETE FROM orientation_rejected_proposal WHERE initiative_id = $1`, [epInitiativeId]]);
});
await check('qui a écarté puis quitté l’initiative : son nom reste lisible des membres, d’eux seuls (AO28)', async () => {
  // Un compte qui n'apparaît nulle part ailleurs : aucune autre règle ne le rend lisible.
  const departed = `parti-${epInitiativeId}`;
  await inOwnerTransaction([`INSERT INTO app_user (id, email, display_name) VALUES ($1, $2, 'Dora Partie')`, [departed, `${departed}@exemple.test`]]);
  try {
    await inOwnerTransaction([
      `INSERT INTO orientation_rejected_proposal (advice_id, proposal_index, initiative_id, kind, title, guide_version, rejected_by)
       VALUES ($1, 0, $2, 'risk', 'Amende', 'test-17', $3)`,
      [adviceId, epInitiativeId, departed],
    ]);
    if (offered) assert.equal((await advice()).rejected[0].rejectedBy.displayName, 'Dora Partie');
    await inTransaction(async (as) => {
      const name = 'SELECT display_name FROM app_user WHERE id = $1';
      assert.deepEqual((await as(chloe, name, [departed])).rows, [{ display_name: 'Dora Partie' }]);
      assert.equal((await as(admin, name, [departed])).rowCount, 0);
    });
  } finally {
    await inOwnerTransaction([`DELETE FROM orientation_rejected_proposal WHERE initiative_id = $1`, [epInitiativeId]]);
    await inOwnerTransaction([`DELETE FROM app_user WHERE id = $1`, [departed]]);
  }
});
await check('initiative archivée : rien ne s’écarte en base (AO57)', () =>
  inTransaction(async (as) => {
    await as(alice, 'UPDATE initiative SET archived_at = now() WHERE id = $1', [epInitiativeId]);
    await assert.rejects(as(alice, reject, risk()), /row-level security/);
  }),
);
