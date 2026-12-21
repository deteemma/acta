// Guide de l'assistant (spécification « L'assistant qui oriente le BA », AO49 et AO51 ;
// ticket 13). Valeurs attendues : la spécification.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { describe, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { adviceGuideText, parseAssistantGuide, sessionGuideText } from './assistant-guide.js';

const themes = [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `## Thème ${n} — Nom ${n}\n\nConsignes du thème ${n}.`).join('\n\n');
const SAMPLE = `---
version: 1.0
---

# Guide d'exemple

## Partie commune

Vouvoyez le BA.

${themes}
`;

describe('Guide de l’assistant (AO49, AO51)', () => {
  test('une séance reçoit la partie commune et celle de son thème seulement', () => {
    const text = sessionGuideText(parseAssistantGuide(SAMPLE), 3);
    assert.match(text, /Vouvoyez le BA\./);
    assert.match(text, /Consignes du thème 3\./);
    assert.doesNotMatch(text, /Consignes du thème [124-8]\./);
  });

  test('l’avis reçoit la partie commune et les huit thèmes, et la version est lue', () => {
    const guide = parseAssistantGuide(SAMPLE);
    const text = adviceGuideText(guide);
    assert.equal(guide.version, '1.0');
    assert.match(text, /Vouvoyez le BA\./);
    for (let n = 1; n <= 8; n++) assert.match(text, new RegExp(`Consignes du thème ${n}\\.`));
  });

  test('un guide sans version, sans partie commune ou sans l’un des huit thèmes est refusé', () => {
    assert.throws(() => parseAssistantGuide(SAMPLE.replace('version: 1.0\n', '')), /version/);
    assert.throws(() => parseAssistantGuide(SAMPLE.replace('## Partie commune', '## Autre')), /Partie commune/);
    assert.throws(() => parseAssistantGuide(SAMPLE.replace('## Thème 5 — Nom 5', '## Thème cinq')), /Thème 5/);
    assert.throws(() => parseAssistantGuide(SAMPLE.replace('## Thème 5 — Nom 5', '## Thème 4 — Nom 4')), /Thème 4/);
  });

  // Les deux guides versés au dépôt (AO49) : découpés comme il faut, avec une version.
  for (const file of ['avis-d-orientation.md', 'questionnement.md'])
    test(`le guide versé ${file} a une version, une partie commune et les huit thèmes`, () => {
      const text = readFileSync(fileURLToPath(new URL(`../assistant-guides/${file}`, import.meta.url)), 'utf8');
      assert.doesNotThrow(() => parseAssistantGuide(text));
    });
});
