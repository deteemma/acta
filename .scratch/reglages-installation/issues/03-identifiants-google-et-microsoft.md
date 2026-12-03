# 03: Identifiants Google et Microsoft

**What to build:** Dans l'onglet « Connexions », tout administrateur saisit ou remplace l'identifiant et le secret de Google et de Microsoft. ACTA les transmet à Keycloak, en respectant les garde-fous de l'ADR-0027.

**Blocked by:** 02 — Réglages d'installation et adresse de l'assistant

**Status:** ready-for-agent

Règles : [spécification](../spec.md) RI6, RI7, RI10, RI12, RI15 à RI19 ; ADR-0027, ADR-0029.

- [ ] Par fournisseur, identifiant et secret avec leur origine et le bouton « Revenir à la valeur du fichier » (RI6, RI7).
- [ ] L'API reçoit aussi `GOOGLE_CLIENT_SECRET` et `MICROSOFT_CLIENT_SECRET` du `.env` (`compose.yaml`), pour pouvoir revenir à la valeur du fichier.
- [ ] Secret masqué, jamais renvoyé par l'API ni réaffiché ; remplacé seulement par ressaisie ; historique « valeur modifiée » (RI12).
- [ ] « Configuré » dès que l'identifiant client est renseigné, du fichier ou de l'Administration (RI15).
- [ ] Fournisseur non configuré qui reçoit ses identifiants : interrupteur utilisable, fournisseur toujours désactivé (RI16).
- [ ] Effacement, ou retour à un fichier sans identifiant, refusé tant que le fournisseur est activé, avec un message qui invite à le désactiver d'abord (RI17).
- [ ] Remplacement des identifiants d'un fournisseur activé : confirmation d'avertissement, sans blocage (RI18).
- [ ] Transmission à Keycloak à l'enregistrement et réapplication au démarrage de l'API, avec le rôle `manage-identity-providers` déjà en place (RI19).
- [ ] Section de `scripts/roles/` étendue (RI20).
- [ ] Tous les libellés en français et en anglais (ADR-0013).
- [ ] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires
