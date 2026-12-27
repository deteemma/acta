// Section 49 : api/src/db/schema.ts décrit la base réelle, table par table et
// colonne par colonne. `tsc` ne voit pas une colonne oubliée quand elle ne sert
// que dans du SQL écrit à la main (rétrospective de l'assistant qui oriente, 27.12.2026).
// Seuls les noms sont comparés, pas les types. Rien n'est écrit en base.
import { readFileSync } from 'node:fs';
import { assert, check, inOwnerTransaction } from './commun.mjs';

console.log('\nSchéma de la base');

/**
 * Tables que l'API ne lit jamais elle-même : le registre des migrations
 * (api/src/migrations/run.ts), les numéros de référence (migration 0012) et le
 * dernier état d'un ticket (migration 0018), tenus par des fonctions de la base.
 */
const NOT_DECLARED = new Set(['schema_migration', 'reference_counter', 'ticket_snapshot']);

/** Noms des membres du corps d'une interface, indentés de deux espaces. */
const members = (body) => [...body.matchAll(/^ {2}(\w+)\??: *([^\n]*)/gm)].map(([, name, type]) => ({ name, type }));

/** Colonnes déclarées, par table, d'après l'interface `Database`. */
function declaredColumns(source) {
  const interfaces = new Map(
    [...source.matchAll(/^(?:export )?interface (\w+)(?: extends (\w+))? \{\n([\s\S]*?)^\}/gm)].map(([, name, parent, body]) => [name, { parent, body }]),
  );
  const aliases = new Map([...source.matchAll(/^export type (\w+) = (\w+);/gm)].map(([, name, target]) => [name, target]));
  const columnsOf = (name) => {
    const found = interfaces.get(aliases.get(name) ?? name);
    assert.ok(found, `interface ${name} illisible dans schema.ts`);
    return [...(found.parent ? columnsOf(found.parent) : []), ...members(found.body).map((m) => m.name)];
  };
  return new Map(members(interfaces.get('Database').body).map(({ name, type }) => [name, columnsOf(type.replace(';', ''))]));
}

await check('chaque table et chaque colonne de la base est dans api/src/db/schema.ts, et inversement', async () => {
  const declared = declaredColumns(readFileSync('/schema.ts', 'utf8'));
  const { rows } = await inOwnerTransaction([
    `SELECT c.table_name, array_agg(c.column_name::text) AS columns
       FROM information_schema.columns c
       JOIN information_schema.tables t USING (table_schema, table_name)
      WHERE c.table_schema = 'public' AND t.table_type = 'BASE TABLE'
      GROUP BY c.table_name`,
  ]);
  const actual = new Map(rows.map((row) => [row.table_name, row.columns]));
  const gaps = [];
  for (const [table, columns] of actual) {
    if (NOT_DECLARED.has(table)) continue;
    const known = declared.get(table);
    if (!known) gaps.push(`table ${table} absente de schema.ts`);
    else for (const column of columns) if (!known.includes(column)) gaps.push(`${table}.${column} absente de schema.ts`);
  }
  for (const [table, columns] of declared) {
    const real = actual.get(table);
    if (!real) gaps.push(`table ${table} absente de la base`);
    else for (const column of columns) if (!real.includes(column)) gaps.push(`${table}.${column} absente de la base`);
  }
  assert.deepEqual(gaps, []);
});
