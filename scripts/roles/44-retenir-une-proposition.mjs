// Retenir une proposition de l'avis d'orientation (carte « assistant qui oriente
// le BA », ticket 16 ; spécification AO25 à AO27, AO29, AO57, AO58). alice
// propriétaire, bruno contributeur, chloé lectrice ; admin non membre. L'avis du
// test est écrit par le compte propriétaire de la base, sans Ollama.
import { admin, alice, assert, bruno, call, check, chloe, code, env, inOwnerTransaction, pg } from './commun.mjs';

console.log('\nRetenir une proposition — barrière 1 : API (guards NestJS)');
export let rpInitiativeId;
const offered = (await call(alice, 'GET', '/config')).body?.orientation === true;
const path = (resource) => `/initiatives/${rpInitiativeId}/${resource}`;

/** Les six sortes, et une exigence qui cite le besoin proposé (AO25). */
const proposals = [
  { kind: 'stakeholder', title: 'Service juridique', text: 'Valide la conformité.', justification: 'J', roles: ['regulator'], influence: 'high', interest: 'medium' },
  { kind: 'need', title: 'Conformité', text: 'T', justification: 'J', nature: 'problem', stakeholderIds: [], stakeholderProposals: [0] },
  { kind: 'requirement', title: 'Registre', text: 'Énoncé', justification: 'J', type: 'business', needIds: [], needProposals: [1], parentId: null, stakeholderIds: [] },
  { kind: 'question', title: 'Quels délais ?', text: 'T', justification: 'J', stakeholderIds: [] },
  { kind: 'risk', title: 'Amende', text: 'T', justification: 'J', probability: 'low', impact: 'high' },
  { kind: 'action', title: 'Atelier', text: 'T', justification: 'J', taskId: '4.1', techniqueId: null },
];
let adviceId;
const proposal = (index) => ({ proposal: { adviceId, index } });
const created = {};

await check('alice crée l’initiative, bruno contributeur, chloé lectrice, et un avis à six propositions', async () => {
  const r = await call(alice, 'POST', '/initiatives', { code: `${code.slice(0, 8)}RP`, name: 'Retenir' });
  assert.equal(r.status, 201);
  rpInitiativeId = r.body.id;
  assert.equal((await call(alice, 'POST', `${path('members')}`, { email: 'bruno@exemple.test', role: 'contributor' })).status, 204);
  assert.equal((await call(alice, 'POST', `${path('members')}`, { email: 'chloe@exemple.test', role: 'reader' })).status, 204);
  const advice = await inOwnerTransaction([
    `INSERT INTO orientation_advice
       (initiative_id, read_at, locale, guide_version, situation, theme, theme_reason, to_do, proposals, read_elements)
     VALUES ($1, now(), 'fr', 'test-16', 'Situation', 2, 'Raison', '[]', $2, '[]') RETURNING id`,
    [rpInitiativeId, JSON.stringify(proposals)],
  ]);
  adviceId = advice.rows[0].id;
});

await check('chloé (lectrice) ne retient rien : 403 (AO29)', async () => {
  const r = await call(chloe, 'POST', path('stakeholders'), { name: 'Service juridique', kind: 'group', roles: [], ...proposal(0) });
  assert.equal(r.status, 403);
});
await check('bruno retient une partie prenante : créée avec la mention, dans le formulaire modifié (AO26, AO27)', async () => {
  const r = await call(bruno, 'POST', path('stakeholders'), { name: 'Juristes', kind: 'group', roles: ['regulator'], ...proposal(0) });
  assert.equal(r.status, 201);
  assert.equal(r.body.proposedByAssistant, true);
  assert.equal(r.body.createdBy.userId, bruno.sub, 'qui l’a retenue : l’historique de création');
  created.stakeholder = r.body.id;
});
await check('une proposition ne se retient pas deux fois : 409 (AO26)', async () => {
  const r = await call(alice, 'POST', path('stakeholders'), { name: 'Encore', kind: 'group', roles: ['regulator'], ...proposal(0) });
  assert.deepEqual([r.status, r.body.refusal], [409, 'proposalAlreadyRetained']);
});
await check('autre sorte, position ou avis inconnus : refusés sans rien créer', async () => {
  const wrongKind = await call(bruno, 'POST', path('needs'), { title: 'x', nature: 'problem', ...proposal(0) });
  assert.deepEqual([wrongKind.status, wrongKind.body.refusal], [400, 'proposalNotOffered']);
  const wrongIndex = await call(bruno, 'POST', path('needs'), { title: 'x', nature: 'problem', ...proposal(9) });
  assert.deepEqual([wrongIndex.status, wrongIndex.body.refusal], [400, 'proposalNotOffered']);
  const unknown = await call(bruno, 'POST', path('needs'), {
    title: 'x',
    nature: 'problem',
    proposal: { adviceId: '00000000-0000-4000-8000-000000000000', index: 1 },
  });
  assert.deepEqual([unknown.status, unknown.body.refusal], [400, 'proposalNotOffered']);
  const riskAsQuestion = await call(bruno, 'POST', path('tickets'), { type: 'question', title: 'x', ...proposal(4) });
  assert.deepEqual([riskAsQuestion.status, riskAsQuestion.body.refusal], [400, 'proposalNotOffered']);
  assert.equal((await call(bruno, 'GET', path('needs'))).body.length, 0);
});
await check('besoin, exigence liée, Question, Risque et Action retenus, chacun par sa route habituelle (AO21, AO25)', async () => {
  const need = await call(bruno, 'POST', path('needs'), { title: 'Conformité', nature: 'problem', stakeholderIds: [created.stakeholder], ...proposal(1) });
  assert.deepEqual([need.status, need.body.proposedByAssistant], [201, true]);
  created.need = need.body;
  const requirement = await call(alice, 'POST', path('requirements'), { title: 'Registre', statement: 'Énoncé', type: 'business', needIds: [need.body.id], ...proposal(2) });
  assert.deepEqual([requirement.status, requirement.body.proposedByAssistant], [201, true]);
  const question = await call(bruno, 'POST', path('tickets'), { type: 'question', title: 'Quels délais ?', ...proposal(3) });
  assert.deepEqual([question.status, question.body.proposedByAssistant], [201, true]);
  created.question = question.body.id;
  const risk = await call(bruno, 'POST', path('tickets'), { type: 'risk', title: 'Amende', probability: 'low', impact: 'high', ...proposal(4) });
  assert.deepEqual([risk.status, risk.body.proposedByAssistant], [201, true]);
  const action = await call(bruno, 'POST', path('actions'), { title: 'Atelier', taskId: '4.1', ...proposal(5) });
  assert.deepEqual([action.status, action.body.proposedByAssistant], [201, true]);
  // L'API du mobile (« Mes actions ») renvoie la mention.
  const mine = (await call(bruno, 'GET', '/actions/mine')).body.find((a) => a.id === action.body.id);
  assert.equal(mine?.proposedByAssistant, true);
});
await check('élément créé à la main : sans mention ; mention non modifiable (AO27)', async () => {
  const byHand = await call(bruno, 'POST', path('needs'), { title: 'À la main', nature: 'opportunity' });
  assert.deepEqual([byHand.status, byHand.body.proposedByAssistant], [201, false]);
  const renamed = await call(bruno, 'PATCH', `${path('stakeholders')}/${created.stakeholder}`, { name: 'Service juridique', proposedByAssistant: false });
  assert.deepEqual([renamed.status, renamed.body.proposedByAssistant], [200, true]);
});
if (offered) {
  await check('l’avis dit ce qui est retenu, à tous ses membres ; élément supprimé : sans lien (AO26)', async () => {
    assert.equal((await call(bruno, 'DELETE', `${path('tickets')}/${created.question}`)).status, 204);
    const advice = (await call(chloe, 'GET', path('orientation-advice'))).body.advice;
    assert.equal(advice.id, adviceId);
    assert.deepEqual(advice.retained.map((r) => r.index), [0, 1, 2, 3, 4, 5]);
    assert.deepEqual(advice.retained[0].element, { id: created.stakeholder, label: 'Service juridique' });
    assert.equal(advice.retained[1].element.label, created.need.reference);
    assert.equal(advice.retained[3].element, null, 'élément supprimé');
    assert.equal((await call(admin, 'GET', path('orientation-advice'))).status, 404);
  });
}
await check('initiative archivée : rien ne se retient (AO16, AO29)', async () => {
  // Le Risque redevient retenable, pour l'essayer sur l'initiative archivée.
  await inOwnerTransaction([`DELETE FROM orientation_retained_proposal WHERE advice_id = $1 AND proposal_index = 4`, [adviceId]]);
  assert.equal((await call(alice, 'PUT', `/initiatives/${rpInitiativeId}/archive`)).status, 200);
  const r = await call(alice, 'POST', path('tickets'), { type: 'risk', title: 'Amende', ...proposal(4) });
  assert.equal(r.status, 403);
  assert.equal((await call(alice, 'DELETE', `/initiatives/${rpInitiativeId}/archive`)).status, 200);
});
await check('avis remplacé : ses propositions ne se retiennent plus (AO26)', async () => {
  const old = adviceId;
  await inOwnerTransaction([`UPDATE orientation_advice SET id = gen_random_uuid() WHERE initiative_id = $1`, [rpInitiativeId]]);
  const r = await call(alice, 'POST', path('tickets'), { type: 'risk', title: 'Amende', proposal: { adviceId: old, index: 4 } });
  assert.deepEqual([r.status, r.body.refusal], [400, 'proposalNotOffered']);
  adviceId = (await inOwnerTransaction([`SELECT id FROM orientation_advice WHERE initiative_id = $1`, [rpInitiativeId]])).rows[0].id;
});

console.log('\nRetenir une proposition — barrière 2 : base (RLS PostgreSQL)');

/** Une transaction annulée ; `as(user, query, params)` joue la requête comme cet utilisateur (admin : l'administrateur). */
async function inTransaction(steps) {
  const client = new pg.Client({ connectionString: env.DATABASE_URL });
  await client.connect();
  const as = async (user, query, params = []) => {
    await client.query(`SELECT set_config('app.user_id', $1, true), set_config('app.is_admin', $2, true)`, [user.sub, String(user === admin)]);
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
const retain = `INSERT INTO orientation_retained_proposal (advice_id, proposal_index, initiative_id, kind, guide_version, element_id)
  VALUES ($1, $2, $3, 'risk', 'test-16', gen_random_uuid())`;
const retained = 'SELECT 1 FROM orientation_retained_proposal WHERE initiative_id = $1';

await check('ce qui est retenu : lu par les membres, jamais par l’administrateur non membre', () =>
  inTransaction(async (as) => {
    // Six retenues, moins le Risque rendu retenable plus haut.
    for (const user of [alice, bruno, chloe]) assert.equal((await as(user, retained, [rpInitiativeId])).rowCount, 5);
    assert.equal((await as(admin, retained, [rpInitiativeId])).rowCount, 0);
  }),
);
await check('retenir : propriétaire ou contributeur, pour l’avis en vigueur de l’initiative, une seule fois (AO26, AO57)', () =>
  inTransaction(async (as) => {
    await assert.rejects(as(chloe, retain, [adviceId, 4, rpInitiativeId]), /row-level security/);
    await assert.rejects(as(admin, retain, [adviceId, 4, rpInitiativeId]), /row-level security/);
    await assert.rejects(as(bruno, retain, ['00000000-0000-4000-8000-000000000000', 4, rpInitiativeId]), /row-level security/);
    // Autre sorte que la proposition à cet index, ou index hors de l'avis (migration 0061).
    await assert.rejects(as(bruno, retain, [adviceId, 3, rpInitiativeId]), /row-level security/);
    await assert.rejects(as(bruno, retain, [adviceId, 40, rpInitiativeId]), /row-level security/);
    await as(bruno, retain, [adviceId, 4, rpInitiativeId]);
    await assert.rejects(as(alice, retain, [adviceId, 4, rpInitiativeId]), /duplicate key/);
    for (const user of [alice, bruno]) {
      assert.equal((await as(user, `UPDATE orientation_retained_proposal SET kind = 'need' WHERE initiative_id = $1`, [rpInitiativeId])).rowCount, 0);
      assert.equal((await as(user, `DELETE FROM orientation_retained_proposal WHERE initiative_id = $1`, [rpInitiativeId])).rowCount, 0);
    }
  }),
);
await check('initiative archivée : rien ne se retient en base (AO57)', () =>
  inTransaction(async (as) => {
    await as(alice, 'UPDATE initiative SET archived_at = now() WHERE id = $1', [rpInitiativeId]);
    await assert.rejects(as(alice, retain, [adviceId, 4, rpInitiativeId]), /row-level security/);
  }),
);
await check('la mention « proposé par l’assistant » ne se pose pas à la main, ni ne se retire (AO27)', () =>
  inTransaction(async (as) => {
    await as(bruno, `INSERT INTO need (id, initiative_id, title, nature, assistant_guide_version) VALUES (gen_random_uuid(), $1, 'Faux', 'problem', 'test-16')`, [rpInitiativeId]);
    await assert.rejects(as(bruno, 'SET CONSTRAINTS ALL IMMEDIATE'), /sans proposition retenue/);
  }),
);
await check('la mention reste après une modification en base (AO27)', () =>
  inTransaction(async (as) => {
    await as(bruno, 'UPDATE stakeholder SET assistant_guide_version = NULL, name = $2 WHERE id = $1', [created.stakeholder, 'Autre nom']);
    const { rows } = await as(chloe, 'SELECT assistant_guide_version FROM stakeholder WHERE id = $1', [created.stakeholder]);
    assert.deepEqual(rows, [{ assistant_guide_version: 'test-16' }]);
  }),
);
