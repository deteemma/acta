# 11: Retrait de l'ébauche PowerSync

**What to build:** L'ébauche PowerSync, jamais utilisée, quitte ACTA, ainsi que tout ce qui s'y rapporte dans le mobile, Docker, `.env.example` et `INSTALL.md`. Le mobile continue de fonctionner en ligne comme aujourd'hui, et le socle n'est pas touché.

**Status:** done (validé par la responsable fonctionnelle le 04.12.2026)

Règles : [spécification](../spec.md) HL35 ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md), décision 7.

- [x] `powersync/` supprimé.
- [x] `mobile/src/powersync.ts` et `mobile/src/OfflineInitiatives.tsx` supprimés. `OFFLINE_MODE` et `EXPO_PUBLIC_HORS_LIGNE` retirés de `mobile/src/config.ts` et de leurs usages. La liste des initiatives passe toujours par `OnlineInitiatives`.
- [x] Modules `@powersync/react-native` et `@op-engineering/op-sqlite` retirés de `mobile/package.json` et du verrou pnpm.
- [x] Service `powersync` et profil `mobile-hors-ligne` retirés de `compose.yaml`.
- [x] Variables `POWERSYNC_*` et commentaire « Mobile hors ligne » retirés de `.env.example`.
- [x] `INSTALL.md` : option `--hors-ligne` retirée de l'étape 3, `mobile-hors-ligne` retiré de l'exemple `COMPOSE_PROFILES`.
- [x] `deployer.sh` : « powersync » retiré de la liste des fichiers alignés sur l'étiquette.
- [x] Recherche finale : plus aucune mention de PowerSync dans ACTA, hors des ADR et de `.scratch/`.
- [ ] Le mobile démarre dans Expo Go et « Mes actions », la fiche, la création rapide et la liste des initiatives fonctionnent en ligne comme avant. Lint et types du mobile (`npx expo lint`, `npx tsc --noEmit`) passent.
- [x] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires

### 04.12.2026 — Décision de la responsable fonctionnelle

**Publication `powersync` de la base** (créée par la migration 0002, absente de HL35) : supprimée par une nouvelle migration, `0056_retrait_de_la_publication_powersync.sql`. Les migrations déjà passées ne se modifient pas : leur nom et leurs commentaires gardent la trace de PowerSync, comme un historique, au même titre que les ADR.

**Identifiant facultatif à la création d'une initiative** (prévu pour que le mobile hors ligne crée l'initiative localement) : retiré, il ne sert plus. L'API donne toujours l'identifiant ; un identifiant envoyé par l'appelant est ignoré.

### 04.12.2026 — Réalisation

- Retirés aussi, par voie de conséquence : le champ `powersyncUrl` de `/api/config` (`PublicConfigDto`) et la lecture de `COMPOSE_PROFILES` par l'API, qui ne servaient qu'à l'ébauche ; les mentions dans `README.md`, `mobile/.env.example`, `docs/ajouter-entite-partagee.md` et `docs/renommer-entite-partagee.md`.
- `npx expo lint`, `npx tsc --noEmit` et la construction du paquet Android (`npx expo export`) passent. Reste à vérifier sur un téléphone, dans Expo Go : « Mes actions », la fiche, la création rapide et la liste des initiatives.

### 04.12.2026 — Validation

Essai dans Expo Go (Android, Chrome par défaut, contre la production) : l'application se charge, mais la connexion ne revient pas dans Expo Go. Keycloak accepte le compte et renvoie bien vers `exp://…/--/auth?code=…`, le téléphone ne rouvre pas Expo Go. Ce blocage est antérieur au ticket et sans lien avec lui. La responsable valide le ticket 11 sans l'essai sur téléphone : la case « Expo Go » est reprise par le [ticket 18](18-connexion-du-mobile-dans-expo-go.md).
