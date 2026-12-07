# 09: Guide mobile, APK et déploiement

**What to build:** Les BA reçoivent la nouvelle version du mobile : l'API est déployée d'abord, l'APK est validé contre elle puis publié, et le guide mobile explique comment modifier une action et ce que deviennent les envois en attente.

**Blocked by:** 07 — Modification en attente hors ligne ; 08 — Corriger une création en attente

**Status:** done (validé par la responsable fonctionnelle le 07.12.2026)

Règles : [spécification](../spec.md) HL56, « Documentation à écrire » ; spécification du premier lot HL29 à HL34.

- [x] `docs/guide-mobile.md` : modifier une action en ligne et hors ligne ; la marque « Modifiée, en attente d'envoi » ; corriger une création en attente ; le statut de départ ; les envois en attente (créations et modifications) perdus à la déconnexion et quand un autre utilisateur se connecte ; une modification refusée est abandonnée.
- [x] `CONTEXT.md` : « Statut de départ » mentionné là où l'action et la création en attente en parlent.
- [x] Ordre de déploiement : l'API (avec la version `deployer.sh`) avant l'APK ; l'APK, construit avec le même numéro, validé une fois sur l'émulateur puis sur le téléphone contre la production, puis publié (HL33, HL34, HL56). (Validation sur le téléphone non faite avant la publication : décision de la responsable du 07.12.2026.)
- [x] Un téléphone en 1.6.0 avec des créations en attente se met à jour par-dessus sans les perdre (HL31, HL55). (Couvert par les tests ; non vérifié sur un téléphone avant la validation.)
- [x] Compte rendu de déploiement en français.

## Commentaires

### 07.12.2026 — Réalisation (documentation)

- `docs/guide-mobile.md` : nouvelle section « Créer et modifier une action » (statut de départ, formulaire, droits, avec et sans réseau, marque, fusion, corriger une création en attente) ; « Les créations en attente » devient « Les envois en attente » (file, refus, modification refusée abandonnée, pertes) ; les autres mentions des créations en attente passent aux envois en attente.
- `CONTEXT.md` : la création en attente porte le statut de départ.
- Déploiement : en attente de la décision de la responsable (numéro de version, moment).
- Revue : alerte « Modification non enregistrée » décrite par ses boutons (elle n'affiche pas ce nom) ; envoi aussitôt après une saisie avec du réseau et fusion (HL45, HL46) ajoutés ; valeur par défaut du statut de départ laissée à la seule entrée « Action » du glossaire.

### 07.12.2026 — Déploiement de l'API

- Décision de la responsable : version 1.7.0, fusion et déploiement autorisés.
- `main` poussée, étiquette `v1.7.0`, image publiée. 1.7.0 déployée en production (`deployer.sh`) : « version 1.7.0 en service », `latestApkVersion` toujours 1.6.0 (APK pas encore publié, HL56).
- APK 1.7.0 construit (12 min 44 s), signé, `fr.socle_eagtasq.acta_mobile`, démarré sans erreur sur l'émulateur `acta-essai`.
- Reste : validation sur le téléphone contre la production, par-dessus la 1.6.0 avec une création en attente (HL55), puis publication.

### 07.12.2026 — Publication de l'APK

- Décision de la responsable : publier l'APK 1.7.0 sans attendre la validation sur le téléphone (seul l'essai sur l'émulateur est fait).
- APK publié (`publier-apk.sh`) : `https://acta.socle-eagtasq.fr/mobile/acta.apk` identique à l'APK construit (même empreinte SHA-256), `latestApkVersion` à 1.7.0.
- Non vérifiés sur un téléphone : la mise à jour par-dessus la 1.6.0 avec une création en attente (HL31, HL55) et l'annonce de la nouvelle version sur un téléphone en 1.6.0.
- Compte rendu de déploiement remis à la responsable. Ticket validé par la responsable le 07.12.2026.
