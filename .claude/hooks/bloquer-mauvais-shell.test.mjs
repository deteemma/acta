// Tests du garde-fou des commandes, lancés par `pnpm lint` : chaque commande est
// jouée à travers le hook, comme le fait Claude Code (code 2 = refusée).
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { test } from 'node:test';

const hook = join(import.meta.dirname, 'bloquer-mauvais-shell.mjs');
const run = (command, tool = 'Bash') => {
  const input = JSON.stringify({ tool_name: tool, tool_input: { command } });
  const { status, stderr } = spawnSync(process.execPath, [hook], { input, encoding: 'utf8' });
  return { refused: status === 2, status, advice: stderr };
};
const SCRATCH = 'C:/Users/x/AppData/Local/Temp/claude/s/1/scratchpad';

const refused = {
  'heredoc vers le dépôt': "cat > docs/a.md <<'E'\nE",
  'heredoc ajouté à un fichier du dépôt': "cat >> docs/a.md <<'E'\nE",
  'heredoc vers le dépôt, erreurs redirigées': "cat > docs/a.md 2>/dev/null <<'E'\nE",
  'heredoc vers le dépôt, par une variable': "f=docs/a.md; cat > $f <<'E'\nE",
  'heredoc vers une variable inconnue': "cat > $f <<'E'\nE",
  'cat sans entrée': 'cat > notes.md',
  'cat sans entrée, même vers le dossier temporaire': `cat > ${SCRATCH}/a.txt; ls`,
  'python -': 'python - <<E\nE',
  'construction Docker sous Git Bash': 'docker compose up -d --build',
};
for (const [label, command] of Object.entries(refused)) test(`refusé : ${label}`, () => assert.equal(run(command).status, 2));

const accepted = {
  'heredoc vers le dossier temporaire': `cat > ${SCRATCH}/a.mjs <<'E'\nE`,
  'heredoc vers le dossier temporaire, par une variable': `S=${SCRATCH}; cat > $S/a.mjs <<'E'\nE`,
  'variable entre guillemets, sur une autre ligne': `export S="${SCRATCH}"\ncat > "\${S}/a.mjs" <<'E'\nE`,
  'variable définie par une autre': `S=${SCRATCH}\nD=$S/essai\ncat > $D/a.mjs <<'E'\nE`,
  'dossier de mktemp': "D=$(mktemp -d); cat > $D/a.mjs <<'E'\nE",
  'heredoc vers $TEMP': "cat > $TEMP/a.mjs <<'E'\nE",
  'entrée fournie par <': 'cat > /dev/null </dev/null',
  'entrée fournie par un tube': `ls | cat > ${SCRATCH}/a.txt`,
  'lecture ordinaire': 'cat docs/a.md | head -5',
  'script Python du dossier temporaire': `python ${SCRATCH}/a.py`,
  'démarrage sans construction': 'docker compose up -d',
  'script par Git Bash': 'bash scripts/tester-roles.sh',
};
for (const [label, command] of Object.entries(accepted)) test(`accepté : ${label}`, () => assert.equal(run(command).status, 0));

test('bash depuis PowerShell : refusé, sauf à travers ssh', () => {
  assert.equal(run('bash scripts/sql.sh "SELECT 1"', 'PowerShell').status, 2);
  assert.equal(run("ssh vps 'cd /opt; bash ./deployer.sh acta 1.0.0'", 'PowerShell').status, 0);
});

test('un refus d’écriture conseille Write ou Edit, jamais un heredoc', () => {
  for (const command of ['cat > notes.md', "cat > docs/a.md <<'E'\nE"]) {
    const { advice } = run(command);
    assert.match(advice, /outil Write/);
    assert.doesNotMatch(advice, /heredoc|EOF/);
  }
});
