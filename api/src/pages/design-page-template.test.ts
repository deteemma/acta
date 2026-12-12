import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { DESIGN_PAGE_TEMPLATE_ID } from '@app/shared';

// `DESIGN_PAGE_TEMPLATE_ID` (module des thèmes) recopie l'identifiant du modèle
// livré « Conception », rangé au thème 7 (TH6, TH8) : ce test les garde alignés.
test('l’identifiant du modèle « Conception » des thèmes est celui que livre la migration 0026', async () => {
  const migration = await readFile(resolve(import.meta.dirname, '../../migrations/0026_modeles_de_page_livres.sql'), 'utf8');
  const design = /\('([0-9a-f-]{36})', '5\.1', 'Conception', 'Design',/.exec(migration);
  assert.ok(design, 'modèle « Conception » introuvable dans la migration 0026');
  assert.equal(design[1], DESIGN_PAGE_TEMPLATE_ID);
});
