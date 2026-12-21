// Rejeu des guides (AO52) : met en forme lisible les avis rejoués (sortie/res/*-avis-*.json),
// après les contrôles d'ACTA (parseOrientationAnswer : AO15, AO17, AO23, AO24). Écrit
// sortie/avis.md, avec pour chaque avis ce qu'ACTA a retiré ou laissé vide.
// Usage : node lire-avis.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chargerBabok, DIR, lireInitiative, shared } from './donnees.mjs';

const { parseOrientationAnswer, themeName } = shared;
const babok = chargerBabok();
const res = join(DIR, 'sortie', 'res');
const sortes = { stakeholder: 'Partie prenante', need: 'Besoin', requirement: 'Exigence', question: 'Question', risk: 'Risque', action: 'Action' };
const lignes = ['# Avis rejoués', ''];

for (const fichier of readdirSync(res).filter((f) => f.includes('-avis-')).sort()) {
  const nom = fichier.includes('jeune') ? 'jeune' : 'avancee';
  const lu = lireInitiative(nom, babok);
  const reponse = JSON.parse(readFileSync(join(res, fichier), 'utf8'));
  const duree = Math.round(reponse.total_duration / 1e9);
  lignes.push(`## ${fichier.replace('.json', '')} (${Math.floor(duree / 60)} min ${duree % 60} s, ${reponse.eval_count} tokens écrits)`, '');
  const brut = JSON.parse(reponse.message.content);
  const avis = parseOrientationAnswer(reponse.message.content, lu.reading);
  if (!avis) {
    lignes.push('**Réponse inexploitable** (« l’assistant n’a pas pu répondre »).', '');
    continue;
  }
  lignes.push('**Où en est l’initiative**', '', avis.situation, '');
  lignes.push(`**Le thème sur lequel travailler** : ${avis.theme} — ${themeName('fr', avis.theme)}`, '', avis.themeReason, '');
  lignes.push('**Ce qui est à faire**', '');
  for (const t of avis.toDo) lignes.push(`- ${t.taskId}${t.suggestedAction ? ` (renvoi : ${t.suggestedAction.key})` : ''} : ${t.text}`);
  lignes.push('', '**Ce que l’assistant propose**', '');
  for (const p of avis.proposals) {
    const { kind, title, text, justification, ...champs } = p;
    lignes.push(`- **[${sortes[kind]}] ${title}** — ${text}`, `  - Pourquoi : ${justification}`, `  - Champs : ${JSON.stringify(champs)}`);
  }
  const retirees = brut.proposals.length - avis.proposals.length;
  if (retirees > 0) {
    const gardees = new Set(avis.proposals.map((p) => p.title));
    lignes.push('', `*Retirées par ACTA (AO23 doublon d’une action suggérée, AO24 sans sorte ou sans titre) : ${retirees}* —`);
    for (const p of brut.proposals.filter((q) => !gardees.has(q.title?.trim()))) lignes.push(`  - [${p.kind}] ${p.title} (tâche ${p.babok_task ?? '—'}, technique ${p.technique ?? '—'})`);
  }
  lignes.push('');
}
writeFileSync(join(DIR, 'sortie', 'avis.md'), lignes.join('\n'));
console.log('sortie/avis.md écrit');
