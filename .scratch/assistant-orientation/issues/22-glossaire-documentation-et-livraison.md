# 22: Glossaire, documentation et livraison

**What to build:** Mettre à jour le glossaire et la documentation d'installation, mettre en service les guides validés au ticket 13, puis déployer la version 1.9.0 en production.

**Blocked by:** 13 — Première version des deux guides et des deux initiatives fictives ; 21 — Administration : réglages de nuit et chiffres

**Status:** done (validé par la responsable fonctionnelle le 25.12.2026)

Règles : [spécification](../spec.md), « Mises à jour de la documentation », « Cas limites » (procédures existantes), AO59.

- [x] `CONTEXT.md` : « Assistant », « Demande à l'assistant », « Guide de l'assistant », « Passage de nuit », « Avis de l'assistant », comme le prévoit la spécification.
- [x] `INSTALL.md`, « Assistant » : brancher l'API au réseau `assistant-modele`, `OLLAMA_URL` donnée à l'API ; `.env.example` : les trois variables de nuit et le rôle d'`OLLAMA_URL` ; commentaire « Hermes ↔ Ollama » de `compose.yaml` corrigé.
- [x] Spécification des thèmes : TH17 renvoie à AO20 pour le dernier avis.
- [x] Guides validés au ticket 13 mis en service, version notée (avis 1.1, questionnement 1.2).
- [x] Relecture d'ensemble des textes anglais par la responsable : quatre corrections acceptées et appliquées (25.12.2026).
- [x] Revue de code du chantier ; remarques non corrigées dans un ticket de dette ([23](23-dette-de-revue.md)).
- [x] Version 1.9.0 déployée le 25.12.2026 (étiquette `v1.9.0`), sans APK ; en production : réseau vers Ollama vérifié, Caddy et sites vérifiés depuis le PC.
- [x] Premier passage de nuit contrôlé : celui du 25.12.2026 a démarré au déploiement sans avis à produire, la production ne contenant aucune initiative (remise à zéro du 23.12.2026). À contrôler le lendemain de la création de la première initiative. Contrôlé le 30.12.2026 : premier avis réel produit dans la nuit du 28.12.2026, à la première tentative, en 3 min 44 (guide 1.1) ; contenu validé par la responsable fonctionnelle le 30.12.2026.

## Compte rendu (25.12.2026)

**Guides** : l'avis d'orientation envoie désormais le guide validé 1.1, entier ; le questionnement utilisait déjà le 1.2. Les deux sont lus dans l'image Docker (vérifié). Le guide provisoire `0-essai` est retiré ; les chiffres le montrent encore pour les avis déjà produits en local.

**Documentation** : la plus grande partie d'`INSTALL.md`, de `.env.example` et de `compose.yaml` avait été faite aux tickets 14 à 21. Ajouté : le cas d'une installation déjà en service (rien à brancher à la main, l'API rejoint le réseau au déploiement). Glossaire : les cinq entrées prévues, et « Avis non lu », étendue aux tours et aux conclusions (AO40).

**Textes anglais** : les 115 textes nouveaux sont dans [`textes-22/textes-anglais.md`](../textes-22/textes-anglais.md), avec quatre corrections, acceptées par la responsable et appliquées le 25.12.2026.

**Revue d'ensemble du chantier** (depuis la 1.8.0), un défaut corrigé : le nom d'une personne qui avait écarté une proposition puis quitté l'initiative pouvait être remplacé par son identifiant de compte dans « Écartée par… » (AO28). Migration 0069, contrôlée dans la section 45. Aucun défaut trouvé dans les permissions, le passage de nuit, les relances, les limites ni les chiffres. Deux questions de règle et les remarques de code sont dans le [ticket 23](23-dette-de-revue.md).

**Aussi dans la 1.9.0**, hors de ce chantier : le film du logotype (14,3 Mo au lieu de 2,2 Mo), les titres d'écran alignés à gauche et la dette de revue des thèmes.

**Production avant déploiement**, lue le 25.12.2026 sans rien modifier : 1.8.0 en service, `OLLAMA_URL` remplie, Ollama branché sur `acta-assistant-modele`, site joignable. Les trois variables de nuit y sont absentes : les valeurs de départ s'appliqueront (02:00, 1 tentative, 30 minutes). Un déploiement après 02:00 lance aussitôt un premier passage pour toutes les initiatives.
