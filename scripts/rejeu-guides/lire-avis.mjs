// Rejeu des guides (AO52) : met en forme lisible les avis rejoués (sortie/res/*-avis-*.json),
// après les contrôles d'ACTA (parseOrientationAnswer : AO15, AO17, AO23, AO24). Écrit
// sortie/avis.md, avec pour chaque avis ce qu'ACTA a retiré ou laissé vide.
// Usage : node lire-avis.mjs
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { DIR, loadBabok, readInitiative, shared } from './donnees.mjs';

const { parseOrientationAnswer, themeName, translate } = shared;
const babok = loadBabok();
const results = join(DIR, 'sortie', 'res');
const lines = ['# Avis rejoués', ''];

for (const file of readdirSync(results).filter((f) => f.includes('-avis-')).sort()) {
  const read = readInitiative(file.includes('jeune') ? 'jeune' : 'avancee', babok);
  const response = JSON.parse(readFileSync(join(results, file), 'utf8'));
  const duration = Math.round(response.total_duration / 1e9);
  lines.push(`## ${file.replace('.json', '')} (${Math.floor(duration / 60)} min ${duration % 60} s, ${response.eval_count} tokens écrits)`, '');
  const raw = JSON.parse(response.message.content);
  const advice = parseOrientationAnswer(response.message.content, read.reading);
  if (!advice) {
    lines.push('**Réponse inexploitable** (« l’assistant n’a pas pu répondre »).', '');
    continue;
  }
  lines.push('**Où en est l’initiative**', '', advice.situation, '');
  lines.push(`**Le thème sur lequel travailler** : ${advice.theme} — ${themeName('fr', advice.theme)}`, '', advice.themeReason, '');
  lines.push('**Ce qui est à faire**', '');
  for (const t of advice.toDo) lines.push(`- ${t.taskId}${t.suggestedAction ? ` (renvoi : ${t.suggestedAction.key})` : ''} : ${t.text}`);
  lines.push('', '**Ce que l’assistant propose**', '');
  for (const { kind, title, text, justification, ...fields } of advice.proposals)
    lines.push(`- **[${translate('fr', `proposalKind.${kind}`)}] ${title}** — ${text}`, `  - Pourquoi : ${justification}`, `  - Champs : ${JSON.stringify(fields)}`);
  const removed = raw.proposals.length - advice.proposals.length;
  if (removed > 0) {
    const kept = new Set(advice.proposals.map((p) => p.title));
    lines.push('', `*Retirées par ACTA (AO23 doublon d’une action suggérée, AO24 sans sorte ou sans titre) : ${removed}* —`);
    for (const p of raw.proposals.filter((q) => !kept.has(q.title?.trim()))) lines.push(`  - [${p.kind}] ${p.title} (tâche ${p.babok_task ?? '—'}, technique ${p.technique ?? '—'})`);
  }
  lines.push('');
}
writeFileSync(join(DIR, 'sortie', 'avis.md'), lines.join('\n'));
console.log('sortie/avis.md écrit');
