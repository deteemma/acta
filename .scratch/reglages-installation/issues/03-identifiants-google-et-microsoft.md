# 03: Identifiants Google et Microsoft

**What to build:** Dans l'onglet « Connexions », tout administrateur saisit ou remplace l'identifiant et le secret de Google et de Microsoft. ACTA les transmet à Keycloak, en respectant les garde-fous de l'ADR-0027.

**Blocked by:** 02 — Réglages d'installation et adresse de l'assistant

**Status:** ready-for-human (réalisé le 03.12.2026, en attente de validation)

Règles : [spécification](../spec.md) RI6, RI7, RI10, RI12, RI15 à RI19 ; ADR-0027, ADR-0029.

- [x] Par fournisseur, identifiant et secret avec leur origine et le bouton « Revenir à la valeur du fichier » (RI6, RI7).
- [x] L'API reçoit aussi `GOOGLE_CLIENT_SECRET` et `MICROSOFT_CLIENT_SECRET` du `.env` (`compose.yaml`), pour pouvoir revenir à la valeur du fichier.
- [x] Secret masqué, jamais renvoyé par l'API ni réaffiché ; remplacé seulement par ressaisie ; historique « valeur modifiée » (RI12).
- [x] « Configuré » dès que l'identifiant client est renseigné, du fichier ou de l'Administration (RI15).
- [x] Fournisseur non configuré qui reçoit ses identifiants : interrupteur utilisable, fournisseur toujours désactivé (RI16).
- [x] Effacement, ou retour à un fichier sans identifiant, refusé tant que le fournisseur est activé, avec un message qui invite à le désactiver d'abord (RI17).
- [x] Remplacement des identifiants d'un fournisseur activé : confirmation d'avertissement, sans blocage (RI18).
- [x] Transmission à Keycloak à l'enregistrement et réapplication au démarrage de l'API, avec le rôle `manage-identity-providers` déjà en place (RI19).
- [x] Section de `scripts/roles/` étendue (RI20).
- [x] Tous les libellés en français et en anglais (ADR-0013).
- [x] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires

### 03.12.2026 — Réalisation

- Onglet « Connexions » : sous les interrupteurs, une partie « Identifiants des fournisseurs » avec, pour Google puis Microsoft, l'identifiant client et le secret client (origine, « Revenir à la valeur du fichier »), puis l'historique de ces quatre réglages.
- Secret : champ masqué, toujours vide à l'ouverture ; l'écran indique seulement « secret enregistré, masqué » ou « aucun secret ». L'API ne le renvoie jamais, et la base refuse qu'il entre dans l'historique, même par son propriétaire (migration 0054) : l'historique affiche « valeur modifiée ».
- Un fournisseur non configuré qui reçoit son identifiant client devient « configuré », reste désactivé, et ce choix « désactivé » est enregistré à votre nom (il apparaît dans « modifié le … par … » du fournisseur).
- Transmission à Keycloak à chaque enregistrement ou retour au fichier ; si Keycloak refuse, rien n'est enregistré. Au démarrage, l'API ne réapplique que les valeurs remplacées dans l'Administration ; les valeurs du fichier restent celles que le socle a données à Keycloak (ADR-0029).
- `scripts/roles/38-reglages-d-installation.mjs` : section étendue (droits, secret jamais renvoyé, RI16, RI17, transmission à Keycloak), avec remise en état de la base et de Keycloak en fin de section.

### Points soumis à la responsable fonctionnelle

1. **RI17 appliquée aussi au secret** : le retour à la valeur du fichier est refusé tant que le fournisseur est activé si le fichier n'a pas d'identifiant **ou pas de secret** (la spécification écrit « pas d'identifiant », l'ADR-0029 « pas d'identifiants »). Message : « Le fichier de configuration ne donne pas cette valeur, et le fournisseur est activé : désactivez-le d'abord. »
2. **Confirmation RI18** demandée à l'enregistrement d'une nouvelle valeur seulement, pas au « Revenir à la valeur du fichier » d'un fournisseur activé. Faut-il la demander aussi dans ce cas ?
3. **Fournisseur configuré plus tard par le fichier** : sans choix enregistré, il s'active de lui-même au redémarrage, comme le prévoit l'ADR-0027 (« à l'installation, un fournisseur est activé si ses identifiants sont présents »). Rien n'a changé sur ce point.

### 03.12.2026 — Décisions de la responsable fonctionnelle

1. RI17 vaut aussi pour le secret : accepté.
2. Pas de confirmation au « Revenir à la valeur du fichier » d'un fournisseur activé : la confirmation reste réservée à l'enregistrement d'une nouvelle valeur.
3. Un fournisseur configuré plus tard par le fichier s'active de lui-même au redémarrage (ADR-0027) : comportement conservé.
