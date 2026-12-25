// Rejeu des guides (AO52) : requêtes Ollama /api/chat de l'avis d'orientation pour les deux
// initiatives fictives, construites comme ACTA les construit (orientationRequest), avec le
// guide versé au dépôt. Écrit sortie/payloads/ et sortie/donnees-{nom}.md (ce que lit le modèle).
// Usage : node construire-avis.mjs [essais par initiative, 5 par défaut]
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chatRequest, DIR, loadBabok, readGuide, readInitiative, shared } from './donnees.mjs';

const { adviceGuideText, orientationRequest } = shared;
const attempts = Number(process.argv[2] ?? 5);

const guide = readGuide('avis-d-orientation.md');
const babok = loadBabok();
const output = join(DIR, 'sortie');
rmSync(join(output, 'payloads'), { recursive: true, force: true });
mkdirSync(join(output, 'payloads'), { recursive: true });

let count = 0;
for (let attempt = 1; attempt <= attempts; attempt++)
  for (const name of ['jeune', 'avancee']) {
    const read = readInitiative(name, babok);
    if (attempt === 1) writeFileSync(join(output, `donnees-${name}.md`), read.text);
    const request = orientationRequest({ locale: read.locale, guide: adviceGuideText(guide), data: read.text, reading: read.reading });
    writeFileSync(join(output, 'payloads', `${String(++count).padStart(2, '0')}-avis-${name}-${attempt}.json`), chatRequest(request));
  }
console.log(`${count} requêtes dans sortie/payloads/ (guide ${guide.version})`);
