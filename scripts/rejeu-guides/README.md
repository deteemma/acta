# Rejeu des guides de l'assistant

Revue des Guides de l'assistant (spécification « L'assistant qui oriente le BA », AO52) : Claude rejoue l'avis d'orientation sur deux initiatives **fictives**, et une séance de questionnement où la responsable fonctionnelle joue le BA. Jamais une initiative réelle.

- `initiatives/jeune.json`, `initiatives/avancee.json` : les deux initiatives fictives, codes d'ACTA, lecture datée du 25.11.2026.
- `donnees.mjs` : met en forme les données avec les fonctions d'ACTA (`@app/shared`), comme l'avis d'orientation et la séance les lisent.
- Guides : `shared/assistant-guides/`.
- `sortie/` : fichiers produits, non versés. Les résultats à garder vont dans le dossier du ticket de revue.

## Préparer (PC, application démarrée)

```bash
pnpm --filter @app/shared build
bash scripts/rejeu-guides/preparer-babok.sh
```

## Avis d'orientation

1. `node scripts/rejeu-guides/construire-avis.mjs 1` : deux requêtes (jeune, avancée) dans `sortie/payloads/`, et les données lues dans `sortie/donnees-*.md`.
2. Envoyer au serveur (`/tmp/rejeu-guides`) : `appeler.mjs`, `lancer-serveur.sh` et `payloads/` (archive en base64, voir la mémoire « serveur de production »), recopier chaque requête pour cinq essais, puis lancer détaché : `setsid nohup bash lancer-serveur.sh > lancement.log 2>&1 < /dev/null &`. Environ 4 min 30 par avis à froid, 1 min 30 ensuite.
3. Rapatrier `res/` et `journal.txt` dans `sortie/`, puis `node scripts/rejeu-guides/lire-avis.mjs` : `sortie/avis.md`, après les contrôles d'ACTA (AO15, AO17, AO23, AO24).

## Séance de questionnement

Le dossier `/tmp/rejeu-guides` du serveur doit contenir `appeler.mjs` et `lancer-serveur.sh`. Pour chaque tour (exemple : initiative jeune, thème 3) :

```bash
node seance.mjs tour jeune 3 && bash envoyer-seance.sh && node seance.mjs reponse jeune 3
# réponses du BA, une par ligne, « - » pour sans réponse :
node seance.mjs repondre jeune 3 reponses.txt
```

Puis, ou dès que `reponse` annonce que l'assistant décide de conclure : `node seance.mjs conclure jeune 3 && bash envoyer-seance.sh && node seance.mjs reponse jeune 3`. Les propositions de l'avis en cours se notent dans `sortie/propositions-avis.txt`, une par ligne, sous la forme `- Question : Titre (en attente)` (ou `retenue`, `écartée`). L'état est dans `sortie/seance/etat-{nom}-{thème}.json` ; pour recommencer une séance, ou si ce fichier date d'avant le ticket 23 (autre forme), l'effacer d'abord.

Après la revue : effacer `/tmp/rejeu-guides` sur le serveur.
