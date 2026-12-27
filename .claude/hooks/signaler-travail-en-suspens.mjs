// Hook SessionStart : signale le travail laissé en suspens par une session
// précédente (rétrospective « Réglages d'installation », 04.12.2026) :
// fichiers modifiés non commités, commits de main non poussés, tickets prêts.
// Ne fait rien d'autre que l'afficher ; aucune commande réseau.
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const git = (...args) => {
  try {
    // trimEnd seulement : la première ligne de `git status --porcelain` commence par un espace.
    return execFileSync('git', args, { cwd: process.env.CLAUDE_PROJECT_DIR || '.', encoding: 'utf8' }).trimEnd();
  } catch {
    return null;
  }
};

const notes = [];

const changed = (git('status', '--porcelain') ?? '')
  .split('\n')
  .filter(Boolean)
  .filter((line) => !line.slice(3).startsWith('.claude/worktrees/'));
if (changed.length > 0) {
  notes.push(
    `Fichiers modifiés non commités sur la branche ${git('branch', '--show-current')} :\n` +
      changed.map((line) => `  ${line}`).join('\n') +
      '\nLes signaler à la responsable fonctionnelle avant tout nouveau travail, et faire décider leur sort.',
  );
}

const unpushed = git('rev-list', '--count', 'origin/main..main');
if (unpushed && unpushed !== '0') {
  notes.push(`main a ${unpushed} commit(s) non poussé(s) : pousser main (CLAUDE.md, Règles).`);
}

// Tickets prêts mais pas réalisés : ceux de la rétrospective des thèmes ont attendu
// deux déploiements sans que personne ne les voie (rétrospective du 27.12.2026).
const root = join(process.env.CLAUDE_PROJECT_DIR || '.', '.scratch');
const ready = (existsSync(root) ? readdirSync(root) : [])
  .map((topic) => `${topic}/issues`)
  .filter((dir) => existsSync(join(root, dir)))
  .flatMap((dir) => readdirSync(join(root, dir)).map((file) => `${dir}/${file}`))
  .filter((file) => file.endsWith('.md') && /^\*\*Status:\*\* *ready-for-agent/m.test(readFileSync(join(root, file), 'utf8')));
if (ready.length > 0) {
  notes.push(
    `Tickets prêts et non réalisés :\n${ready.map((file) => `  .scratch/${file}`).join('\n')}` +
      '\nLes rappeler à la responsable fonctionnelle quand elle demande la suite ou clôt un chantier ; elle choisit lesquels commencer.',
  );
}

if (notes.length > 0) console.log(`Travail en suspens d'une session précédente :\n${notes.join('\n')}`);
