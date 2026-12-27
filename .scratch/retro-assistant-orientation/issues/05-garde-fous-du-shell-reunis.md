# 05: Garde-fous du shell réunis

**What to build:** Un seul garde-fou vérifie les commandes, avec un seul conseil par cas, et laisse passer les écritures dans le dossier temporaire.

**Blocked by:** —

**Status:** ready-for-human (réalisé le 27.12.2026, en attente de validation)

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 6). Constaté en jouant les deux hooks :
- `bloquer-cat-sans-entree.mjs` conseille « fournir le contenu par un heredoc (cat > f <<'EOF') », ce que `bloquer-mauvais-shell.mjs` refuse ;
- `cat > $S/a.mjs <<E` est refusé quand `$S` désigne le dossier temporaire : seul le mot « scratchpad » écrit en toutes lettres est reconnu ;
- `cat > /dev/null </dev/null` est refusé, alors que l'entrée est fournie.

- [x] Un seul hook, dans `bloquer-mauvais-shell.mjs` ; l'autre fichier et son entrée de `.claude/settings.json` sont retirés.
- [x] Chaque refus conseille l'outil Write ou Edit, jamais un heredoc.
- [x] Une variable affectée dans la même commande est remplacée par sa valeur avant de juger la destination.
- [x] Une entrée fournie par `<` n'est plus refusée.
- [x] Les cas ci-dessus et les refus voulus (fichier du dépôt, `python -`, construction Docker sous Git Bash, `bash` depuis PowerShell) ont un test, lancé par `pnpm lint` ou le pre-commit.
