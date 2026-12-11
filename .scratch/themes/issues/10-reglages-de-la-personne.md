# 10: Réglages de la personne : bulles d'aide et repli du texte attendu

**What to build:** Deux réglages gardés pour chaque utilisateur, sur tous ses appareils, comme sa langue : les bulles d'aide activées ou non (activées par défaut) et « Ce qui est attendu de vous » replié ou non (déplié par défaut). Une migration les ajoute ; l'API du compte (« moi ») les lit et les modifie. Pas d'écran dans ce ticket : les tickets 11 et 13 s'en servent.

**Blocked by:** —

**Status:** done (validé par la responsable fonctionnelle le 11.12.2026)

Règles : [spécification](../spec.md) TH20 (repli), TH32 (interrupteur), TH39 ; décision d'implémentation « Réglages de la personne » ; cas limite « Valeur absente ».

- [x] Migration : deux colonnes sur `app_user`, avec leur valeur par défaut (bulles activées, bloc déplié), valables aussi pour les utilisateurs existants ; règles RLS vérifiées par `pnpm lint`.
- [x] API « moi » : lecture des deux réglages, modification de l'un ou de l'autre par l'utilisateur lui-même ; schéma commun dans `@app/shared`.
- [x] Ajout sans rien retirer : un APK existant n'est pas touché (TH39).
- [x] `scripts/tester-roles.sh` : nouvelle section — chacun lit et modifie les siens, lecteur compris ; personne ne modifie ceux d'un autre.

## Commentaires

- 11.12.2026 — Question de revue tranchée par la responsable fonctionnelle : les réglages ne sont pas privés en lecture ; il suffit que chacun ne modifie que les siens. Aucune règle ajoutée en base.
