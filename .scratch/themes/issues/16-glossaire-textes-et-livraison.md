# 16: Glossaire, textes restants et livraison

**What to build:** Les textes qui nomment encore le tableau de bord parlent du Parcours, le glossaire décrit le Parcours tel que réalisé, puis la nouvelle version est déployée en production après validation de la responsable.

**Blocked by:** 12 — Créer depuis un thème ; 13 — Liste au passage ; 15 — Icônes de l'approche d'analyse et de l'Extension Agile

**Status:** ready-for-agent

Règles : [spécification](../spec.md) TH42 (dernière ligne), « Documentation à écrire » ; cas limite « Versions client et serveur ».

- [ ] Textes de l'assistant : « décomptes du tableau de bord » → « décomptes du Parcours » ; « Les actions suggérées du tableau de bord » → « Les actions suggérées du Parcours », et leur anglais (TH42). Clés devenues inutiles retirées.
- [ ] `CONTEXT.md` : « Cadrage en cours » retiré des entrées Thème et Parcours ; entrée Tableau de bord : sur le web, les onglets « Tâches BABOK » et « Actions suggérées » du Parcours ; « Hors des thèmes » et « Bulle d'aide » ajoutés si la responsable le juge utile.
- [ ] Revue de l'ensemble du chantier contre la spécification ; remarques laissées dans le ticket de dette au besoin.
- [ ] Validation de bout en bout par la responsable sur acta.localhost (image reconstruite).
- [ ] Déploiement de la version suivante (`./deployer.sh`), numéro choisi avec la responsable ; aucun APK à publier (le mobile ne change pas).
