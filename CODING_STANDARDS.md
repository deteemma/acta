# Normes de code

Lues par la revue (`/code-review`, axe « Standards »). Ce que vérifient déjà
`pnpm lint` (dont la RLS de chaque table et l'accès à la base), `pnpm typecheck`
et `pnpm test` n'est pas repris ici.

## Architecture

- **ADR** : `docs/adr/` fait foi. Un écart à un ADR est une violation, même
  si le code fonctionne ; la correction est le code, ou un nouvel ADR validé,
  jamais la modification d'un ADR existant.
- **Règles métier, rôles, schémas de validation** : écrits une seule fois dans
  `shared/`, importés par l'API, le web et le mobile. Une règle recopiée dans
  `api/` ou `web/` (une condition, une liste de valeurs, un refus) est une
  violation.
- **Socle** : le module ne le connaît que par les variables de `.env`
  (ADR-0007). Aucun nom d'hôte, de realm ni de base du socle écrit en dur.
- **Mobile face à un autre serveur** : un APK installé parle à la production,
  qui peut être plus ancienne ou plus récente que lui (ADR-0031). Ce que le
  mobile lit à l'API marche avec le serveur de la version précédente : un champ
  ajouté à une réponse est traité comme pouvant manquer (`undefined`), pas
  seulement `null`. Un champ lu sans ce cas est une violation (origine : l'APK
  1.6.0 s'arrêtait face à la production 1.5.0, sans `latestApkVersion`).

- **Formulaire de saisie** (web et téléphone) : déclaré par `useUnsavedForm`
  (`web/src/unsaved-changes.tsx`, `mobile/src/unsaved-changes.tsx`), avec tous ses
  champs, pour que le quitter déclenche l'alerte de modification non enregistrée.
  Sur le web, une sortie passe par `useScreens().goTo` (autre élément, onglet ou
  initiative) ou par `useDialogs().close` (fenêtre de dialogue) ; jamais par un
  changement d'état local qui contournerait l'alerte.

## Permissions (ADR-0006, double barrière)

- Chaque route d'une ressource d'initiative porte son guard
  (`@RequireInitiativeRole(...)`, ou `@RequireAppRole` pour l'administration),
  avec la permission de `shared/src/roles.ts` qui correspond à l'action.
- Chaque nouvelle table a des politiques RLS qui reproduisent les mêmes droits
  que le guard : lecture par les membres, écriture par les rôles prévus,
  initiative archivée en lecture seule.
- Toute requête métier tourne dans le rappel de `DatabaseService.asUser()`
  (ou `asAdmin()`), sur son `tx` ; aucun `tx` conservé au-delà du rappel.
- `scripts/roles/` couvre chaque action de la nouvelle ressource sur les deux
  barrières (API et base), pour chaque rôle, pour l'initiative archivée et, quand
  un droit tient à l'auteur, pour l'auteur qui a perdu son rôle (devenu lecteur,
  retiré de l'initiative). Ce qui reste permis est joué aussi, pas seulement les
  refus.
- Un contrôle de `scripts/roles/` ne porte que sur les lignes que sa section a
  créées (ses initiatives, ses tickets). La base locale contient aussi les
  données de validation de la responsable fonctionnelle : un contrôle sur toute
  une table (« aucune initiative n'a… ») échoue dès qu'elle s'en sert.

## Documentation d'installation (`INSTALL.md`, `.env.example`)

- **Exactitude** : chaque phrase qui décrit un comportement d'ACTA (ce qui
  s'affiche, ce qui est refusé, ce qu'il faut relancer) se retrouve dans le
  code ou dans `compose.yaml`. Une phrase écrite d'après une décision sans
  vérification dans le code est à vérifier par la revue.
- **Décidé seulement** : une règle ou une procédure se rattache à une source
  (spécification, ADR, décision notée dans un ticket). Une procédure sans
  source (conseil, conduite à tenir en cas d'incident) est une violation, à
  retirer ou à soumettre à la responsable fonctionnelle.
- **Même ticket** : un diff qui change un comportement décrit dans
  `INSTALL.md` ou `.env.example` met ces fichiers à jour dans le même ticket.
  Pour chaque comportement changé, la revue cherche dans ces deux fichiers les
  procédures qu'il rend fausses.

## Langues

- Identifiants de code en anglais ; commentaires, messages et libellés en
  français ; libellés affichés passés par `shared/src/i18n.ts` (blocs `fr` et `en`).
- Les termes métier suivent le glossaire `CONTEXT.md` : même mot en français
  dans les libellés, même traduction anglaise dans les identifiants.
- **Glossaire à jour** : pour chaque comportement changé, la revue cherche dans
  `CONTEXT.md` les définitions qu'il rend fausses ou incomplètes, y compris
  celles des termes voisins (« Retenir » quand « Écarter » change).
