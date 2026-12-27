# 06: Mémoire de Claude allégée

**What to build:** La mémoire chargée à chaque session dit où en est ACTA et ce qui vient ensuite, sans l'historique des tickets, déjà dans git et dans `.scratch/`.

**Blocked by:** —

**Status:** ready-for-agent

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 7). La première ligne de `MEMORY.md` fait environ 5 000 caractères, chargés à chaque session, et la note `prochaines-etapes-apres-refonte.md` 24 000. Les deux sont complétées à chaque ticket validé.

- [ ] `MEMORY.md` : une ligne courte par note, au plus 200 caractères.
- [ ] `prochaines-etapes-apres-refonte.md` : l'ordre des chantiers, l'état actuel, ce qui reste ouvert (premier avis réel en production à contrôler), les décisions absentes du dépôt. Rien d'autre.
- [ ] Avant de retirer une information, vérifier qu'elle est dans un ticket, un ADR ou git ; sinon, la garder.
- [ ] La règle d'écriture est notée dans la note elle-même : après un ticket validé, remplacer l'état au lieu d'ajouter une ligne.
- [ ] La responsable relit la version courte avant que l'ancienne soit remplacée.

Ces fichiers sont hors du dépôt, sur ce poste.
