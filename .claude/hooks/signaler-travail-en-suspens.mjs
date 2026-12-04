// Hook SessionStart : signale le travail laissé en suspens par une session
// précédente (rétrospective « Réglages d'installation », 04.12.2026) :
// fichiers modifiés non commités, et commits de main non poussés.
// Ne fait rien d'autre que l'afficher ; aucune commande réseau.
import { execFileSync } from 'node:child_process';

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

if (notes.length > 0) console.log(`Travail en suspens d'une session précédente :\n${notes.join('\n')}`);
