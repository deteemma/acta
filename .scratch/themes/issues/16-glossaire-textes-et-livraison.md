# 16: Glossaire, textes restants et livraison

**What to build:** Les textes qui nomment encore le tableau de bord parlent du Parcours, le glossaire décrit le Parcours tel que réalisé, puis la nouvelle version est déployée en production après validation de la responsable.

**Blocked by:** 12 — Créer depuis un thème ; 13 — Liste au passage ; 15 — Icônes de l'approche d'analyse et de l'Extension Agile

**Status:** done (validé par la responsable fonctionnelle le 12.12.2026, version 1.8.0 déployée le 12.12.2026)

Règles : [spécification](../spec.md) TH42 (dernière ligne), « Documentation à écrire » ; cas limite « Versions client et serveur ».

- [x] Textes de l'assistant : « décomptes du tableau de bord » → « décomptes du Parcours » ; « Les actions suggérées du tableau de bord » → « Les actions suggérées du Parcours », et leur anglais (TH42). Clés devenues inutiles retirées (déjà fait au ticket 09 : `dashboard.open`, `dashboard.kicker`, `tree.dashboard`, `dashboardTab.*` ; les clés `dashboard.*` restantes servent à l'onglet « Tâches BABOK »).
- [x] `CONTEXT.md` : « Cadrage en cours » retiré des entrées Thème et Parcours ; entrée Tableau de bord : sur le web, les onglets « Tâches BABOK » et « Actions suggérées » du Parcours (fait, ainsi que l'entrée Action suggérée) ; « Hors des thèmes », « Ce qui est attendu de vous », « Liste au passage » et « Bulle d'aide » ajoutés, définitions validées par la responsable le 12.12.2026.
- [x] Revue de l'ensemble du chantier contre la spécification : aucune règle réalisée de travers, textes de TH40 à TH42 identiques aux textes de référence ; remarques de normes laissées dans le ticket 17.
- [x] Validation de bout en bout par la responsable sur acta.localhost (image reconstruite) : validé le 12.12.2026.
- [x] Déploiement de la version suivante (`./deployer.sh`), numéro choisi avec la responsable ; aucun APK à publier (le mobile ne change pas). Version 1.8.0 déployée le 12.12.2026 (étiquette `v1.8.0`, image publiée par `publier-image.yml`).

## Incident constaté au déploiement (12.12.2026)

Après le déploiement, aucun site du serveur ne répondait de l'extérieur. Caddy (socle) était arrêté depuis le redémarrage du serveur, vers 09 h 49 UTC : il n'avait pas pu prendre le port 443, déjà occupé par Tailscale (`tailscale serve` de `serveagtasq.tail5fa0f6.ts.net`, réservé au réseau Tailscale, vers `127.0.0.1:8787`). ACTA, mesuraTemporis et la connexion étaient injoignables depuis ce redémarrage, sans lien avec la version 1.8.0.

À la demande de la responsable, Tailscale a été arrêté puis désinstallé du serveur (paquet purgé, dépôt apt retiré), et Caddy relancé (`docker compose up -d caddy` dans `/opt/socle`). Les trois sites répondent de nouveau. Le serveur reste listé dans la console d'administration de Tailscale : à retirer depuis cette console.
