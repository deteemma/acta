// Rejeu des guides (AO52) : requêtes Ollama /api/chat de l'avis d'orientation pour les deux
// initiatives fictives, construites comme ACTA les construit (orientationRequest), avec le
// guide versé au dépôt. Écrit sortie/payloads/ et sortie/donnees-{nom}.md (ce que lit le modèle).
// Usage : node construire-avis.mjs [essais par initiative, 5 par défaut]
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chargerBabok, DIR, lireInitiative, ROOT, shared } from './donnees.mjs';

const { adviceGuideText, orientationRequest, parseAssistantGuide } = shared;
const MODELE = process.env.OLLAMA_MODEL ?? 'batiai/gemma4-26b:iq4';
// Contexte inscrit dans le modèle (ADR-0036).
const CONTEXTE = 131072;
const essais = Number(process.argv[2] ?? 5);

const guide = parseAssistantGuide(readFileSync(join(ROOT, 'shared', 'assistant-guides', 'avis-d-orientation.md'), 'utf8'));
const babok = chargerBabok();
const sortie = join(DIR, 'sortie');
rmSync(join(sortie, 'payloads'), { recursive: true, force: true });
mkdirSync(join(sortie, 'payloads'), { recursive: true });

let n = 0;
for (let essai = 1; essai <= essais; essai++)
  for (const nom of ['jeune', 'avancee']) {
    const lu = lireInitiative(nom, babok);
    if (essai === 1) writeFileSync(join(sortie, `donnees-${nom}.md`), lu.text);
    const { messages, format } = orientationRequest({ locale: lu.locale, guide: adviceGuideText(guide), data: lu.text, reading: lu.reading });
    const corps = { model: MODELE, stream: false, think: false, format, options: { num_ctx: CONTEXTE }, messages };
    writeFileSync(join(sortie, 'payloads', `${String(++n).padStart(2, '0')}-avis-${nom}-${essai}.json`), JSON.stringify(corps));
  }
console.log(`${n} requêtes dans sortie/payloads/ (guide ${guide.version})`);
