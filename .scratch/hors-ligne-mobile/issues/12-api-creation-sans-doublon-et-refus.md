# 12: API : création sans doublon, raisons de refus et dernier APK publié

**What to build:** L'API prépare l'envoi des créations en attente. Elle accepte une action dont l'identifiant est donné par le téléphone, et reconnaît un second envoi de la même création. Elle distingue dans sa réponse les raisons de refus. Elle donne aussi, sans connexion, le numéro du dernier APK publié. Le web ne change pas.

**Status:** done (validé par la responsable fonctionnelle le 04.12.2026)

Règles : [spécification](../spec.md) HL18, HL20, HL21, HL33, « Conséquences pour l'API » ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md) ; [ADR-0031](../../../docs/adr/0031-numero-de-version-du-mobile.md).

- [x] `createActionSchema` (dans `shared/`) accepte un identifiant facultatif (UUID). Sans identifiant, le comportement du web ne change pas.
- [x] Second envoi de la même création : même identifiant et même auteur. L'API renvoie l'action déjà créée, telle qu'elle est en base, sans en créer une deuxième et sans erreur (HL18).
- [x] Identifiant déjà pris par une action d'un autre auteur, ou dans une autre initiative : refus générique, sans rien révéler de cette action (HL20, dernière ligne).
- [x] Raisons de refus distinguées :
  - initiative introuvable ou dont je ne suis plus membre : 404, inchangé ;
  - rôle lecteur : 403 ;
  - initiative archivée : 403 avec un code propre, reconnaissable par le téléphone ;
  - le guard `initiative-role.guard.ts` ne révèle toujours rien à un non-membre.
- [x] Responsable et auteur : l'utilisateur connecté. Les dates sont celles de la réception par le serveur (HL21).
- [x] Numéro du dernier APK publié : lisible sans connexion. Il vient d'un fichier déposé à côté de l'APK, hors de l'image (ADR-0031, décision 4). Sans APK publié, la réponse dit qu'il n'y en a pas.
- [x] Tests de l'API pour chaque cas ci-dessus. `scripts/roles/` : un cas vérifie que le second envoi d'un autre utilisateur avec le même identifiant est refusé.
- [x] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires

### 04.12.2026 — Réalisation

- Refus distingués par `initiativeAccessRefusal` (`shared/src/roles.ts`), pour toutes les routes protégées par le guard : le code `initiativeArchived` part aussi hors de la création d'action ; le web l'ignore et garde son message.
- Identifiant déjà pris : 409 sans motif ni contenu de l'objet. Règle « même création » : `isSameActionCreation` (`shared/src/actions.ts`).
- Dernier APK publié : champ `latestApkVersion` de `/api/config`, lu à chaque demande dans `apk/version.txt` (dossier d'installation, monté en lecture seule sur `/app/apk`, ignoré par Git). Le ticket 17 décrit le dépôt dans `INSTALL.md`.
- `scripts/roles/39-creation-sans-doublon.mjs`.

### 04.12.2026 — Décisions de la responsable fonctionnelle

1. **Lecteur d'une initiative archivée** : le refus est « initiative archivée » (l'archivage est vérifié avant le rôle).
2. **Second envoi après archivage ou passage en lecteur** (première réponse perdue) : le second envoi est refusé, même si l'action existe. Accepté.
3. **Action supprimée entre deux envois** : le second envoi la recrée. Accepté.
