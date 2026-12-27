// Hook PreToolUse (Bash et PowerShell) : envoie chaque commande vers le shell où
// elle fonctionne sur ce poste Windows.
// - `docker compose … --build` sous Git Bash s'arrête sur « additional privileges
//   requested: pass --allow=fs.read=… » (COMPOSE_BAKE=false n'y change rien) ;
//   depuis PowerShell, la construction passe.
// - `bash …` depuis PowerShell lance le bash de WSL, qui ne voit pas docker ;
//   les scripts .sh se lancent depuis l'outil Bash (Git Bash). Sauf à travers
//   `ssh` : ce bash-là tourne sur le serveur.
// - Un fichier du dépôt se modifie avec Edit ou Write (CLAUDE.md) : un script
//   `python -` ou un `cat > fichier <<` réécrit les fins de ligne, abîme les
//   barres obliques inverses et échoue sur les apostrophes des heredocs. Le
//   dossier temporaire reste libre.
// - `cat > fichier` sans entrée attend le clavier jusqu'au délai maximal.
// Tests : bloquer-mauvais-shell.test.mjs, lancés par `pnpm lint`.
let input = '';
for await (const chunk of process.stdin) input += chunk;
const { tool_name: tool, tool_input: toolInput } = JSON.parse(input);
const command = toolInput?.command ?? '';

const segments = command
  .split('\n')
  .flatMap((line) => line.split(/;|&&|\|\||\|/))
  .map((segment) => segment.trim());

const refuse = (segment, advice) => {
  console.error(`Commande refusée : « ${segment} ». ${advice}`);
  process.exit(2);
};

if (tool === 'Bash') {
  const build = segments.find((s) => /^(\w+=\S*\s+)*docker\s+compose\b.*(\s--build\b|\sbuild\b)/.test(s));
  if (build) {
    refuse(
      build,
      'Sous Git Bash, la construction Docker échoue (« additional privileges requested »). ' +
        'La lancer avec l’outil PowerShell, sans autre option : docker compose up -d --build',
    );
  }

  const inlinePython = segments.find((s) => /^(\w+=\S*\s+)*(python3?|py)(\.exe)?\s+-(\s|<|$)/.test(s));
  if (inlinePython) {
    refuse(
      inlinePython,
      'Modifier un fichier du dépôt avec l’outil Edit (plusieurs appels Edit dans une même réponse si besoin). ' +
        'Un script qui n’est pas une modification de fichier s’écrit d’abord dans le scratchpad avec Write, puis s’exécute.',
    );
  }

  // Variables affectées dans la commande : `S=…/scratchpad; cat > $S/a.mjs` se juge sur sa vraie destination.
  const variables = new Map();
  const expand = (text) => text.replace(/\$\{?(\w+)\}?/g, (whole, name) => variables.get(name) ?? whole);
  for (const segment of segments) {
    const [, name, value] = /^(?:export\s+)?(\w+)=("[^"]*"|'[^']*'|\S*)/.exec(segment) ?? [];
    if (name) variables.set(name, expand(value.replace(/^["']|["']$/g, '')));
  }

  const temporary = /scratchpad|AppData[\\/]Local[\\/]Temp|\$\{?(TMP|TEMP|TMPDIR)\b|^\$\(mktemp|^["']?\/tmp\/|^\/dev\//;
  // Un tube avant `cat` lui fournit son entrée : ici, pas de découpe sur « | ».
  for (const segment of command.split('\n').flatMap((line) => line.split(/;|&&|\|\|/)).map((s) => s.trim())) {
    const target = /^cat\s*>>?\s*([^\s<]+)/.exec(segment)?.[1];
    if (target === undefined) continue;
    const advice = 'Écrire le fichier avec l’outil Write (nouveau fichier) ou Edit (ajout à un fichier existant).';
    if (!segment.includes('<')) refuse(segment, `Sans entrée, la commande attend le clavier et reste bloquée. ${advice}`);
    if (segment.includes('<<') && !temporary.test(expand(target))) refuse(segment, advice);
  }
}

if (tool === 'PowerShell' && !/\bssh(\.exe)?\b/i.test(command)) {
  const wsl = segments.find((s) => /^(&\s*)?bash(\.exe)?\s/.test(s));
  if (wsl) {
    refuse(
      wsl,
      'Depuis PowerShell, `bash` est celui de WSL, qui ne trouve pas docker. ' +
        'Lancer ce script avec l’outil Bash (Git Bash).',
    );
  }
}
