# 11: Retrait de l'ébauche PowerSync

**What to build:** L'ébauche PowerSync, jamais utilisée, quitte ACTA, ainsi que tout ce qui s'y rapporte dans le mobile, Docker, `.env.example` et `INSTALL.md`. Le mobile continue de fonctionner en ligne comme aujourd'hui, et le socle n'est pas touché.

**Status:** ready-for-agent

Règles : [spécification](../spec.md) HL35 ; [ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md), décision 7.

- [ ] `powersync/` supprimé.
- [ ] `mobile/src/powersync.ts` et `mobile/src/OfflineInitiatives.tsx` supprimés. `OFFLINE_MODE` et `EXPO_PUBLIC_HORS_LIGNE` retirés de `mobile/src/config.ts` et de leurs usages. La liste des initiatives passe toujours par `OnlineInitiatives`.
- [ ] Modules `@powersync/react-native` et `@op-engineering/op-sqlite` retirés de `mobile/package.json` et du verrou pnpm.
- [ ] Service `powersync` et profil `mobile-hors-ligne` retirés de `compose.yaml`.
- [ ] Variables `POWERSYNC_*` et commentaire « Mobile hors ligne » retirés de `.env.example`.
- [ ] `INSTALL.md` : option `--hors-ligne` retirée de l'étape 3, `mobile-hors-ligne` retiré de l'exemple `COMPOSE_PROFILES`.
- [ ] `deployer.sh` : « powersync » retiré de la liste des fichiers alignés sur l'étiquette.
- [ ] Recherche finale : plus aucune mention de PowerSync dans ACTA, hors des ADR et de `.scratch/`.
- [ ] Le mobile démarre dans Expo Go et « Mes actions », la fiche, la création rapide et la liste des initiatives fonctionnent en ligne comme avant. Lint et types du mobile (`npx expo lint`, `npx tsc --noEmit`) passent.
- [ ] Image Docker reconstruite pour la validation sur acta.localhost.
