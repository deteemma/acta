# 07: Tickets prêts signalés au démarrage d'une session

**What to build:** Au démarrage d'une session, Claude voit la liste des tickets prêts et non réalisés, pour les rappeler à la responsable quand elle demande la suite ou clôt un chantier.

**Blocked by:** —

**Status:** ready-for-human (réalisé le 27.12.2026, en attente de validation)

Origine : rétrospective du chantier de l'assistant qui oriente, 27.12.2026 (piste 1). Les deux tickets de la rétrospective des thèmes, prêts depuis le 12.12.2026, sont restés oubliés pendant deux déploiements.

- [x] Le hook de démarrage (`.claude/hooks/signaler-travail-en-suspens.mjs`) liste les fichiers `.scratch/*/issues/*.md` au statut `ready-for-agent`.
- [x] La responsable choisit lesquels commencer : le hook demande de les rappeler, pas de les réaliser.
