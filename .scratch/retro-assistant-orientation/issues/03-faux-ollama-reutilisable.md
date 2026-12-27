# 03: Faux Ollama réutilisable

**What to build:** Un simulateur d'Ollama gardé dans `scripts/`, pour essayer en local les avis d'orientation et les séances sans le vrai modèle, et une commande qui joue les tests de permissions avec, puis sans adresse d'Ollama.

**Blocked by:** —

**Status:** ready-for-agent

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 4). Un faux Ollama a été récrit dans le dossier temporaire de trois sessions (`faux-ollama.mjs` les 23 et 25.12.2026, `ollama-stub.mjs` le 25.12.2026), puis perdu. Le changement d'`OLLAMA_URL` et le redémarrage de l'API étaient refaits à la main à chaque fois.

- [ ] Le faux Ollama répond aux deux appels d'ACTA (`/api/show`, `/api/chat`) par un avis, un tour ou une conclusion que les lecteurs d'`@app/shared` acceptent.
- [ ] Il peut aussi échouer ou tarder, pour voir les messages d'échec et de délai.
- [ ] Une commande joue `scripts/tester-roles.sh` avec, puis sans adresse d'Ollama, et remet toujours l'API dans son état de départ, même après un échec.
- [ ] Le `.env` n'est jamais modifié : l'adresse passe par l'environnement de la commande.
- [ ] La commande est dans le tableau de `CLAUDE.md`.

Attention : avec une adresse d'Ollama, le passage de nuit du poste démarre aussitôt s'il n'a pas eu lieu ce jour-là, et ses faux avis remplacent ceux des initiatives de validation de la responsable. À empêcher ou à annoncer.
