import { assert, check, call, asUserInDb, inDbTransaction, inOwnerTransaction, alice, bruno, admin, env, pg } from './commun.mjs';

// Réglages d'installation (ADR-0029, reglages-installation ticket 02) :
// l'adresse de l'assistant. Réservés à l'administrateur (RI8, RI20) ; historique
// ni modifié ni effacé, même par le compte applicatif (RI11). Ce que la section
// change par l'API (réglage et lignes d'historique de test) est remis en l'état
// par le compte propriétaire de la base, seul à pouvoir lever la protection.
console.log('\nRéglages d’installation — barrière 1 : API (guards NestJS)');

const PATH = '/admin/installation-settings';
const fileUrl = (env.HERMES_URL ?? '').trim();
const hasKey = Boolean((env.HERMES_API_KEY ?? '').trim());

await check('alice et bruno (non administrateurs) : réglages ni lus, ni remplacés, ni rétablis (403)', async () => {
  for (const u of [alice, bruno]) {
    assert.equal((await call(u, 'GET', `${PATH}/assistant`)).status, 403);
    assert.equal((await call(u, 'PUT', `${PATH}/assistantUrl`, { value: 'http://pirate:8642' })).status, 403);
    assert.equal((await call(u, 'DELETE', `${PATH}/assistantUrl`)).status, 403);
  }
});

await check('admin, réglage inconnu : 404', async () => {
  assert.equal((await call(admin, 'PUT', `${PATH}/HERMES_API_KEY`, { value: 'x' })).status, 404);
  assert.equal((await call(admin, 'DELETE', `${PATH}/DATABASE_URL`)).status, 404);
});

if (!hasKey) {
  await check('sans HERMES_API_KEY : pas d’onglet « Assistant », pas d’adresse réglable (404)', async () => {
    assert.equal((await call(admin, 'GET', `${PATH}/assistant`)).status, 404);
    assert.equal((await call(admin, 'PUT', `${PATH}/assistantUrl`, { value: 'http://assistant:8642' })).status, 404);
  });
} else {
  const { rows: before } = await inOwnerTransaction([`SELECT * FROM installation_setting WHERE setting = 'assistantUrl'`]);
  const { rows: lastBefore } = await inOwnerTransaction([`SELECT coalesce(max(id), 0) AS id FROM installation_setting_change`]);
  const initial = (await call(admin, 'GET', `${PATH}/assistant`)).body;
  // Valeur effective inchangée par la section : l'assistant reste joignable pendant le test.
  const effective = initial?.settings?.find((s) => s.setting === 'assistantUrl')?.value ?? '';
  try {
    await check('admin lit l’onglet « Assistant » : adresse effective, origine, historique (RI7, RI10)', async () => {
      const r = await call(admin, 'GET', `${PATH}/assistant`);
      assert.equal(r.status, 200);
      const [setting] = r.body.settings;
      assert.equal(setting.setting, 'assistantUrl');
      assert.equal(setting.fileHasValue, fileUrl !== '');
      if (!setting.replaced) assert.equal(setting.value, fileUrl.replace(/\/+$/, ''), 'valeur du fichier');
      assert.equal(r.body.installed, setting.value !== '');
      assert.ok(Array.isArray(r.body.history));
    });

    await check('admin, adresse mal formée ou vide : refusée (400), rien n’est enregistré (RI13)', async () => {
      for (const [value, refusal] of [['assistant:8642', 'invalidUrl'], ['ftp://assistant', 'invalidUrl'], ['  ', 'empty']]) {
        const r = await call(admin, 'PUT', `${PATH}/assistantUrl`, { value });
        assert.deepEqual([r.status, r.body?.refusal], [400, refusal], value);
      }
      const { rows } = await inOwnerTransaction([`SELECT count(*)::int AS n FROM installation_setting_change WHERE id > $1`, [lastBefore[0].id]]);
      assert.equal(rows[0].n, 0);
    });

    if (effective) {
      await check('admin remplace l’adresse puis revient au fichier : origine et historique, le plus récent d’abord (RI4, RI6, RI10)', async () => {
        assert.equal((await call(admin, 'PUT', `${PATH}/assistantUrl`, { value: `${effective}/` })).status, 204);
        let r = (await call(admin, 'GET', `${PATH}/assistant`)).body;
        assert.equal(r.settings[0].value, effective, 'sans « / » final');
        assert.ok(r.settings[0].replaced?.byName && r.settings[0].replaced?.at);
        assert.equal(r.history[0].newValue, effective);
        assert.equal(r.history[0].revertedToFile, false);
        if (fileUrl) {
          assert.equal((await call(admin, 'DELETE', `${PATH}/assistantUrl`)).status, 204);
          r = (await call(admin, 'GET', `${PATH}/assistant`)).body;
          assert.equal(r.settings[0].replaced, null, 'valeur du fichier');
          assert.equal(r.history[0].revertedToFile, true);
          assert.equal(r.history[0].oldValue, effective);
          assert.ok(Number(r.history[0].id) > Number(r.history[1].id), 'le plus récent d’abord');
        }
      });
    }

    if (!fileUrl) {
      await check('admin, fichier sans adresse : retour au fichier refusé (409), l’assistant ne disparaît pas', async () => {
        const r = await call(admin, 'DELETE', `${PATH}/assistantUrl`);
        assert.deepEqual([r.status, r.body?.refusal], [409, 'assistantUrlMissingFromFile']);
      });
    }
  } finally {
    // Réglage d'avant la section, et lignes d'historique de test retirées.
    await inOwnerTransaction(
      [`DELETE FROM installation_setting WHERE setting = 'assistantUrl'`],
      ...before.map((row) => [
        `INSERT INTO installation_setting (setting, value, updated_by, updated_by_name, updated_at) VALUES ($1, $2, $3, $4, $5)`,
        [row.setting, row.value, row.updated_by, row.updated_by_name, row.updated_at],
      ]),
      [`ALTER TABLE installation_setting_change DISABLE TRIGGER installation_setting_change_frozen`],
      [`DELETE FROM installation_setting_change WHERE id > $1 AND changed_by = $2`, [lastBefore[0].id, admin.sub]],
      [`ALTER TABLE installation_setting_change ENABLE TRIGGER installation_setting_change_frozen`],
    );
  }
}

console.log('\nRéglages d’installation — barrière 2 : base (RLS)');

await check('base : alice (non administratrice) ne lit ni le réglage ni l’historique, même enregistrés', async () => {
  for (const table of ['installation_setting', 'installation_setting_change']) {
    const r = await inDbTransaction([
      { sub: admin.sub, admin: true, query: `SELECT admin_set_installation_setting('assistantUrl', 'http://essai:8642', '')` },
      { sub: alice.sub, query: `SELECT * FROM ${table}` },
    ]);
    assert.equal(r.rowCount, 0, table);
  }
});

await check('base : alice ne remplace ni ne rétablit le réglage, ni par les fonctions, ni directement', async () => {
  await assert.rejects(asUserInDb(alice.sub, `SELECT admin_set_installation_setting('assistantUrl', 'http://pirate:8642', '')`));
  await assert.rejects(asUserInDb(alice.sub, `SELECT admin_revert_installation_setting('assistantUrl', '')`));
  await assert.rejects(
    asUserInDb(alice.sub, `INSERT INTO installation_setting (setting, value, updated_by, updated_by_name) VALUES ('assistantUrl', 'http://pirate:8642', $1, 'alice')`, [alice.sub]),
  );
});

await check('base : admin remplace puis rétablit, en son nom ; chaque fois une ligne d’historique (RI10)', async () => {
  const r = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_installation_setting('assistantUrl', 'http://essai:8642', 'http://fichier:8642')` },
    { sub: admin.sub, admin: true, query: `SELECT admin_revert_installation_setting('assistantUrl', 'http://fichier:8642')` },
    {
      sub: admin.sub,
      admin: true,
      query: `SELECT old_value, new_value, reverted_to_file, changed_by FROM installation_setting_change
              WHERE changed_at = now() ORDER BY id`,
    },
  ]);
  assert.deepEqual(r.rows, [
    { old_value: 'http://fichier:8642', new_value: 'http://essai:8642', reverted_to_file: false, changed_by: admin.sub },
    { old_value: 'http://essai:8642', new_value: 'http://fichier:8642', reverted_to_file: true, changed_by: admin.sub },
  ]);
});

await check('base : admin n’écrit pas directement le réglage ni l’historique (fonctions seulement)', async () => {
  await assert.rejects(
    asUserInDb(admin.sub, `INSERT INTO installation_setting (setting, value, updated_by, updated_by_name) VALUES ('assistantUrl', 'http://x:1', $1, 'admin')`, [admin.sub], { admin: true }),
  );
  await assert.rejects(
    asUserInDb(
      admin.sub,
      `INSERT INTO installation_setting_change (setting, old_value, new_value, reverted_to_file, changed_by, changed_by_name) VALUES ('assistantUrl', '', 'http://x:1', false, $1, 'admin')`,
      [admin.sub],
      { admin: true },
    ),
  );
});

await check('base : un réglage hors de la liste est refusé (RI2)', async () => {
  await assert.rejects(asUserInDb(admin.sub, `SELECT admin_set_installation_setting('HERMES_API_KEY', 'x', '')`, [], { admin: true }));
});

await check('base : l’historique ne se modifie ni ne s’efface, administrateur et compte applicatif compris (RI11)', async () => {
  for (const sub of [admin.sub, '']) {
    for (const query of [`UPDATE installation_setting_change SET new_value = 'x'`, `DELETE FROM installation_setting_change`]) {
      const r = await inDbTransaction([
        { sub: admin.sub, admin: true, query: `SELECT admin_set_installation_setting('assistantUrl', 'http://essai:8642', '')` },
        { sub, admin: sub !== '', query },
      ]);
      assert.equal(r.rowCount, 0, `${sub || 'compte applicatif'} : ${query}`);
    }
  }
  await assert.rejects(asUserInDb('', `TRUNCATE installation_setting_change`));
});

/** Compte propriétaire, transaction toujours annulée : rien ne reste en base. */
async function asOwnerRolledBack(work) {
  const owner = new pg.Client({ connectionString: env.MIGRATIONS_DATABASE_URL });
  await owner.connect();
  try {
    await owner.query('BEGIN');
    return await work(owner);
  } finally {
    await owner.query('ROLLBACK').catch(() => undefined);
    await owner.end();
  }
}

await check('base : même le propriétaire de la base ne modifie ni n’efface une ligne d’historique (RI11)', async () => {
  for (const query of [`UPDATE installation_setting_change SET new_value = 'x' WHERE id = $1`, `DELETE FROM installation_setting_change WHERE id = $1`]) {
    await asOwnerRolledBack(async (owner) => {
      const { rows } = await owner.query(
        `INSERT INTO installation_setting_change (setting, old_value, new_value, reverted_to_file, changed_by, changed_by_name)
         VALUES ('assistantUrl', '', 'http://essai:8642', false, 'essai', 'essai') RETURNING id`,
      );
      await assert.rejects(owner.query(query, [rows[0].id]), /ne se modifie ni ne s’efface/, query);
    });
  }
  await asOwnerRolledBack(async (owner) => {
    await assert.rejects(owner.query(`TRUNCATE installation_setting_change`), /ne se modifie ni ne s’efface/);
  });
});

await check('base : la valeur remplacée se lit hors de l’administration, sans l’auteur ni l’historique', async () => {
  const r = await inDbTransaction([
    { sub: admin.sub, admin: true, query: `SELECT admin_set_installation_setting('assistantUrl', 'http://essai:8642', '')` },
    { sub: '', query: `SELECT installation_setting_value('assistantUrl') AS value` },
  ]);
  assert.deepEqual(r.rows, [{ value: 'http://essai:8642' }]);
});
