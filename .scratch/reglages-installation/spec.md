# Spécification — Réglages d'installation modifiables par l'administrateur

Décidée avec la responsable fonctionnelle les 01 et 02.12.2026 (séance de questions Q1 à Q21). Décision d'architecture : [ADR-0029](../../docs/adr/0029-reglages-d-installation-par-l-administrateur.md), qui complète l'[ADR-0027](../../docs/adr/0027-activation-des-fournisseurs-de-connexion.md). Vocabulaire : [`CONTEXT.md`](../../CONTEXT.md) (Réglage d'installation, Fournisseur de connexion).

**Statut : décisions validées par la responsable fonctionnelle le 02.12.2026, découpées en tickets 01 à 05.**

## Objectif

Un administrateur modifie depuis l'Administration d'ACTA certaines valeurs du fichier `.env`, sans accès au serveur, et chaque modification est tracée.

## Périmètre

Compris :
- les Réglages d'installation : adresse de l'assistant (`HERMES_URL`), identifiant et secret de Google (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) et de Microsoft (`MICROSOFT_CLIENT_ID`, `MICROSOFT_CLIENT_SECRET`), et le modèle de l'assistant (`OLLAMA_MODEL`) sous condition (RI3) ;
- l'API, la base, les onglets « Connexions » et « Assistant » de l'Administration, `INSTALL.md`.

Non compris :
- toutes les autres variables du `.env` (connexions au socle, Docker, limites mémoire, `HERMES_API_KEY`, `KEYCLOAK_ADMIN_CLIENT_SECRET`) : elles restent modifiables sur le serveur seulement (ADR-0029) ;
- la réécriture du fichier `.env` ;
- le mobile (pas d'écrans d'administration).

## Décisions

### Périmètre (ADR-0029)

- **RI1** — Le fichier `.env` n'est jamais réécrit par ACTA.
- **RI2** — Les Réglages d'installation sont ceux de la liste ci-dessus ; aucune autre variable ne s'affiche dans l'Administration.
- **RI3** — Le modèle de l'assistant n'est un Réglage d'installation que si Hermes respecte le modèle demandé à chaque travail (ticket 01). Sinon, il reste dans le `.env`.

### Valeur et effet

- **RI4** — Le `.env` donne la valeur par défaut. Une valeur saisie par un administrateur l'emporte, y compris après un déploiement ou une modification ultérieure du `.env`.
- **RI5** — Une modification s'applique immédiatement, sans redéploiement ni redémarrage. Une demande à l'assistant déjà en cours se termine avec l'ancienne valeur.
- **RI6** — Pour chaque réglage, l'administrateur peut « Revenir à la valeur du fichier » : la valeur du `.env` s'applique de nouveau, immédiatement.
- **RI7** — Chaque réglage indique l'origine de sa valeur : « valeur du fichier », ou « remplacée le <date> par <administrateur> », accompagnée alors du bouton de RI6.

### Qui et où

- **RI8** — Tout administrateur modifie les Réglages d'installation ; aucun autre rôle ne les voit.
- **RI9** — Chaque réglage apparaît dans l'onglet qui le concerne : Google et Microsoft dans « Connexions », adresse et modèle dans « Assistant ».

### Historique

- **RI10** — Chaque modification et chaque retour à la valeur du fichier ajoutent une ligne : réglage, ancienne valeur, nouvelle valeur, administrateur, date. Chaque onglet montre l'historique de ses réglages, le plus récent d'abord.
- **RI11** — L'historique est conservé sans limite de durée ; personne ne peut l'effacer ni le modifier, administrateur compris.
- **RI12** — Secrets (`GOOGLE_CLIENT_SECRET`, `MICROSOFT_CLIENT_SECRET`) : l'historique indique seulement « valeur modifiée ». Une fois enregistré, un secret n'est jamais réaffiché ni renvoyé par l'API ; son champ est masqué et ne se remplace qu'en ressaisissant la valeur.

### Contrôle de la saisie

- **RI13** — ACTA contrôle seulement la forme : adresse de l'assistant au format `http://` ou `https://`, champs non vides. Aucun essai réel de connexion.
- **RI14** — Le modèle de l'assistant se saisit librement. Un nom faux fait échouer les demandes avec le message habituel d'absence de réponse.

### Fournisseurs de connexion (règles de l'ADR-0027 conservées)

- **RI15** — Un fournisseur est « configuré » dès que son identifiant client est renseigné (fichier ou Administration), comme au ticket 03 de `connexion-externe`.
- **RI16** — Un fournisseur « non configuré » qui reçoit ses identifiants voit son interrupteur devenir utilisable, mais reste désactivé jusqu'à une activation explicite.
- **RI17** — Effacer les identifiants d'un fournisseur activé est refusé : il faut d'abord le désactiver, avec les contrôles de l'ADR-0027. Il en va de même pour un retour à la valeur du fichier lorsque le fichier n'a pas d'identifiant pour ce fournisseur.
- **RI18** — Remplacer les identifiants d'un fournisseur activé demande une confirmation : si les valeurs sont fausses, les Utilisateurs de ce fournisseur ne pourront plus se connecter. Sans blocage.
- **RI19** — ACTA transmet l'identifiant et le secret à Keycloak dès l'enregistrement, et les réapplique au démarrage de l'API, comme l'activation (ADR-0027).

### Sécurité et données

- **RI20** — Les réglages et leur historique sont des données partagées : politiques RLS, guards, section de `scripts/roles/` (ADR-0006).
- **RI21** — Les secrets sont enregistrés en clair dans la base et figurent donc dans les sauvegardes : risque accepté (ADR-0029).

## Tickets

1. [01 — Essai : modèle demandé à Hermes](issues/01-essai-modele-demande-a-hermes.md)
2. [02 — Réglages d'installation et adresse de l'assistant](issues/02-adresse-de-l-assistant.md)
3. [03 — Identifiants Google et Microsoft](issues/03-identifiants-google-et-microsoft.md)
4. [04 — Modèle de l'assistant](issues/04-modele-de-l-assistant.md)
5. [05 — Installation et production](issues/05-installation-et-production.md)
