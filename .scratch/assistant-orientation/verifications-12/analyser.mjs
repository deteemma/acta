// Ticket 12 : analyse les réponses de res/ (rapatriées du serveur). Pour chacune : forme
// (JSON lisible, conforme au schéma), contrôles d'ACTA (AO17, AO23, AO24), durées.
// Écrit resultats.md (tableau) et reponses/ (une réponse lisible par requête).
// Usage : node analyser.mjs
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { KINDS, LEVELS, NATURES, REQ_TYPES, ROLES, TASKS, TECHNIQUES, fieldsByKind, requiredByKind } from './schemas.mjs';

const dir = dirname(fileURLToPath(import.meta.url));
const lire = (...f) => readFileSync(join(dir, ...f), 'utf8');
const TACHES_DU_THEME = {
  1: ['3.1', '3.3', '3.4'], 2: ['3.2', '4.5'], 3: ['4.1', '4.2', '4.3', '4.4'], 4: ['6.1', '6.2', '6.3', '6.4'],
  5: ['5.1', '5.2', '7.1', '7.4'], 6: ['5.3', '5.4', '5.5', '7.2', '7.3'], 7: ['7.5', '7.6'], 8: ['3.5', '8.1', '8.2', '8.3', '8.4', '8.5'],
};
// Références des éléments existants, pour AO24 (élément cité qui n'existe pas).
const refsDe = (t) => new Set(t.match(/\b(?:[A-Z]{2,4}-)?(?:PP|BE|EX|QU|RI|AC)-\d{3}\b/g));
const donnees = {
  jeune: refsDe(lire('..', 'mesures-06', 'donnees', 'jeune.md')),
  avancee: refsDe(lire('..', '..', 'assistant', 'mesures', 'donnees', 'initiative.md')),
};
const VALEURS = { roles: ROLES, influence: LEVELS, interest: LEVELS, nature: NATURES, requirement_type: REQ_TYPES,
  probability: LEVELS, impact: LEVELS, babok_task: TASKS, technique: TECHNIQUES };
const LISTES = ['origin_stakeholders', 'needs', 'sources', 'questioned_stakeholders'];

function controler(nom, json) {
  const [, usage, initiative, variante] = nom.match(/^\d+-(avis|conclusion)-(jeune|avancee)-(plat|sorte|theme)-\d/);
  const ecarts = [];
  const isStr = (v) => typeof v === 'string' && v.trim() !== '';
  if (usage === 'avis') {
    if (!isStr(json.situation)) ecarts.push('situation vide');
    if (/\bfait\b/i.test(json.situation ?? '')) ecarts.push('« fait » dans la situation');
    const n = json.theme?.number;
    if (!Number.isInteger(n) || n < 1 || n > 8) ecarts.push(`thème ${n} hors de 1 à 8`);
    if (!isStr(json.theme?.reason)) ecarts.push('raison vide');
    if (!Array.isArray(json.to_do) || json.to_do.length === 0) ecarts.push('« à faire » vide');
    for (const t of json.to_do ?? []) if (TACHES_DU_THEME[n] && !TACHES_DU_THEME[n].includes(t.babok_task)) ecarts.push(`à faire : tâche ${t.babok_task} hors du thème ${n}`);
  } else {
    if (!isStr(json.synthesis)) ecarts.push('synthèse vide');
    if (!isStr(json.session_note)) ecarts.push('note vide');
  }
  const props = Array.isArray(json.proposals) ? json.proposals : (ecarts.push('propositions absentes'), []);
  let sansChamps = 0, champsEtrangers = 0, refsInconnues = 0, doublonR12 = 0, nonMontrees = 0;
  for (const p of props) {
    if (!KINDS.includes(p.kind) || !isStr(p.title)) { nonMontrees++; continue; }
    if (!isStr(p.justification)) ecarts.push(`« ${p.title} » sans justification`);
    if (requiredByKind[p.kind].some((c) => p[c] === undefined || p[c] === '' || (Array.isArray(p[c]) && p[c].length === 0))) sansChamps++;
    const propres = new Set(['kind', 'title', 'text', 'justification', ...Object.keys(fieldsByKind[p.kind])]);
    if (Object.keys(p).some((c) => !propres.has(c))) champsEtrangers++;
    for (const [c, liste] of Object.entries(VALEURS)) {
      const vals = Array.isArray(p[c]) ? p[c] : p[c] === undefined ? [] : [p[c]];
      for (const v of vals) if (!liste.includes(v)) ecarts.push(`valeur hors liste ${c}=${v}`);
    }
    for (const c of [...LISTES, 'parent_requirement']) {
      const vals = Array.isArray(p[c]) ? p[c] : p[c] ? [p[c]] : [];
      for (const v of vals) if (!donnees[initiative].has(v)) refsInconnues++;
    }
    if (p.kind === 'action' && ['7.2', '7.3'].includes(p.babok_task) && p.technique === '10.37') doublonR12++;
  }
  return { usage, initiative, variante, ecarts, nbProps: props.length, sortes: props.map((p) => p.kind).join(', '),
    sansChamps, champsEtrangers, refsInconnues, doublonR12, nonMontrees, theme: json.theme?.number };
}

rmSync(join(dir, 'reponses'), { recursive: true, force: true });
mkdirSync(join(dir, 'reponses'));
const lignes = [];
for (const f of readdirSync(join(dir, 'res')).filter((x) => /^\d+-.*\.json$/.test(x)).sort()) {
  const nom = f.replace(/\.json$/, '');
  const brut = lire('res', f);
  let r, json, forme = 'conforme', ctl = null;
  try { r = JSON.parse(brut); } catch { lignes.push({ nom, forme: 'réponse HTTP illisible' }); continue; }
  try { json = JSON.parse(r.message?.content ?? ''); ctl = controler(nom, json); }
  catch (e) { forme = `JSON illisible (${e.message.slice(0, 60)})`; }
  if (ctl?.ecarts.length) forme = 'à contrôler';
  writeFileSync(join(dir, 'reponses', `${nom}.json`), json ? JSON.stringify(json, null, 2) : (r.message?.content ?? brut));
  lignes.push({ nom, forme, ctl, s: (r.total_duration / 1e9).toFixed(0), charge: (r.load_duration / 1e9).toFixed(1),
    lus: r.prompt_eval_count, ecrits: r.eval_count, fin: r.done_reason });
}

const t = ['| Requête | Durée (s) | Chargement (s) | Tokens lus | écrits | Fin | Forme | Thème | Propositions (sortes) | Sans les champs de leur sorte | Champs d\'une autre sorte | Références inconnues | Doublon de R12 | Écarts |',
  '|---|---|---|---|---|---|---|---|---|---|---|---|---|---|'];
for (const l of lignes) {
  const c = l.ctl ?? {};
  t.push(`| ${l.nom} | ${l.s ?? ''} | ${l.charge ?? ''} | ${l.lus ?? ''} | ${l.ecrits ?? ''} | ${l.fin ?? ''} | ${l.forme} | ${c.theme ?? ''} | ${c.nbProps ?? ''} (${c.sortes ?? ''}) | ${c.sansChamps ?? ''} | ${c.champsEtrangers ?? ''} | ${c.refsInconnues ?? ''} | ${c.doublonR12 ?? ''} | ${(c.ecarts ?? []).join(' ; ')} |`);
}
// Récapitulatif par cas et variante.
const groupes = {};
for (const l of lignes) {
  const k = l.nom.replace(/^\d+-/, '').replace(/-\d+$/, '');
  (groupes[k] ??= []).push(l);
}
const moy = (xs) => (xs.reduce((a, b) => a + b, 0) / xs.length);
const r = ['| Cas | Essais | JSON lisible | Sans écart | Durée moyenne (s) | min-max (s) | Propositions (moy.) | Sans les champs de leur sorte | Doublons de R12 |', '|---|---|---|---|---|---|---|---|---|'];
for (const [k, ls] of Object.entries(groupes)) {
  const d = ls.map((l) => Number(l.s)).filter(Number.isFinite);
  const ok = ls.filter((l) => l.ctl);
  r.push(`| ${k} | ${ls.length} | ${ok.length}/${ls.length} | ${ls.filter((l) => l.forme === 'conforme').length}/${ls.length} | ${moy(d).toFixed(0)} | ${Math.min(...d)}-${Math.max(...d)} | ${ok.length ? moy(ok.map((l) => l.ctl.nbProps)).toFixed(1) : ''} | ${ok.reduce((a, l) => a + l.ctl.sansChamps, 0)} | ${ok.reduce((a, l) => a + l.ctl.doublonR12, 0)} |`);
}
writeFileSync(join(dir, 'resultats.md'), `# Ticket 12 : résultats de l'essai de réponse structurée\n\nProduit par analyser.mjs.\n\n## Récapitulatif\n\n${r.join('\n')}\n\n## Détail\n\n${t.join('\n')}\n`);
console.log(r.join('\n'));
