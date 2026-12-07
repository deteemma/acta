# 09: Guide mobile, APK et déploiement

**What to build:** Les BA reçoivent la nouvelle version du mobile : l'API est déployée d'abord, l'APK est validé contre elle puis publié, et le guide mobile explique comment modifier une action et ce que deviennent les envois en attente.

**Blocked by:** 07 — Modification en attente hors ligne ; 08 — Corriger une création en attente

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL56, « Documentation à écrire » ; spécification du premier lot HL29 à HL34.

- [x] `docs/guide-mobile.md` : modifier une action en ligne et hors ligne ; la marque « Modifiée, en attente d'envoi » ; corriger une création en attente ; le statut de départ ; les envois en attente (créations et modifications) perdus à la déconnexion et quand un autre utilisateur se connecte ; une modification refusée est abandonnée.
- [x] `CONTEXT.md` : « Statut de départ » mentionné là où l'action et la création en attente en parlent.
- [ ] Ordre de déploiement : l'API (avec la version `deployer.sh`) avant l'APK ; l'APK, construit avec le même numéro, validé une fois sur l'émulateur puis sur le téléphone contre la production, puis publié (HL33, HL34, HL56).
- [ ] Un téléphone en 1.6.0 avec des créations en attente se met à jour par-dessus sans les perdre (HL31, HL55).
- [ ] Compte rendu de déploiement en français.

## Commentaires

### 07.12.2026 — Réalisation (documentation)

- `docs/guide-mobile.md` : nouvelle section « Créer et modifier une action » (statut de départ, formulaire, droits, avec et sans réseau, marque, fusion, corriger une création en attente) ; « Les créations en attente » devient « Les envois en attente » (file, refus, modification refusée abandonnée, pertes) ; les autres mentions des créations en attente passent aux envois en attente.
- `CONTEXT.md` : la création en attente porte le statut de départ.
- Déploiement : en attente de la décision de la responsable (numéro de version, moment).
