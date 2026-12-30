// Ce que le faux Ollama change dans la base locale, avec le compte propriétaire.
// Lancé par scripts/faux-ollama.sh dans l'image d'ACTA, au fuseau de l'API :
//   preparer             : marque le passage de nuit du jour comme fait, pour que ses
//                          faux avis ne remplacent pas ceux des initiatives ; dit s'il l'a ajouté
//   avis <code>          : met en file l'avis d'une seule initiative
//   nettoyer <jour> <oui|non> : retire ce qui précède ; oui : l'API n'a plus d'Ollama ensuite
import { createRequire } from 'node:module';

const pg = createRequire('/app/api/package.json')('pg');
/** Jour réservé aux avis demandés ici : hors des vrais passages, et facile à retirer. */
const FAKE_NIGHT = '2000-01-01';
const UNFINISHED = `status IN ('pending', 'running')`;

const [command, ...args] = process.argv.slice(2);
const client = new pg.Client({ connectionString: process.env.OWNER_URL });
const fail = (message) => {
  throw new Error(message);
};

const commands = {
  async preparer() {
    const { rows } = await client.query(
      `SELECT (SELECT count(*) FROM orientation_job WHERE ${UNFINISHED} AND night <> $1)
            + (SELECT count(*) FROM questioning_turn WHERE ${UNFINISHED}) AS waiting`,
      [FAKE_NIGHT],
    );
    if (Number(rows[0].waiting) > 0) fail(`${rows[0].waiting} avis ou tour(s) de séance attendent le vrai Ollama : le faux y répondrait. Rien n’a été démarré.`);
    const now = new Date();
    const today = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
    const added = await client.query('INSERT INTO orientation_night (night) VALUES ($1) ON CONFLICT DO NOTHING', [today]);
    console.log(`nuit=${added.rowCount ? today : ''}`);
  },

  async avis(code) {
    const { rows } = await client.query('SELECT id, name, archived_at FROM initiative WHERE upper(code) = upper($1)', [code]);
    const [initiative] = rows;
    if (!initiative) fail(`Aucune initiative de code ${code}.`);
    if (initiative.archived_at) fail(`L’initiative ${code} est archivée : pas d’avis.`);
    await client.query('INSERT INTO orientation_night (night) VALUES ($1) ON CONFLICT DO NOTHING', [FAKE_NIGHT]);
    await client.query('DELETE FROM orientation_job WHERE initiative_id = $1 AND night = $2', [initiative.id, FAKE_NIGHT]);
    await client.query('INSERT INTO orientation_job (initiative_id, night, attempts, retry_delay_minutes) VALUES ($1, $2, 1, 30)', [initiative.id, FAKE_NIGHT]);
    console.log(`Avis demandé pour « ${initiative.name} » : il remplacera le sien d’ici une dizaine de secondes.`);
  },

  async nettoyer(night, withoutOllama) {
    await client.query('DELETE FROM orientation_job WHERE night = $1', [FAKE_NIGHT]);
    // Mis en file par un passage survenu entre-temps : sans Ollama, ils attendraient sans fin.
    if (withoutOllama === 'oui') await client.query(`DELETE FROM orientation_job WHERE ${UNFINISHED}`);
    await client.query(
      `DELETE FROM orientation_night n WHERE night = ANY ($1::date[]) AND NOT EXISTS (SELECT FROM orientation_job j WHERE j.night = n.night)`,
      [[FAKE_NIGHT, night].filter((day) => day && day !== '-')],
    );
  },
};

try {
  await client.connect();
  await client.query('BEGIN');
  await (commands[command] ?? (() => fail(`Commande inconnue : ${command}`)))(...args);
  await client.query('COMMIT');
} catch (error) {
  console.error(error.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => undefined);
}
