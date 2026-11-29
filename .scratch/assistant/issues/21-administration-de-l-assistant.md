# 21: Administration de l'assistant

**What to build:** Un onglet « Assistant » de l'administration permet de régler les quatre paramètres de l'assistant et montre des chiffres globaux, sans jamais donner accès aux demandes.

**Blocked by:** 13 — Annulation, échecs et reprise

**Status:** done (validé par la responsable fonctionnelle le 29.11.2026)

Règles : [spécification](../spec.md) AS5, AS20, AS25, AS32 à AS34, AS40.

- [x] Onglet « Assistant » après « Pièces jointes », visible seulement si l'assistant est installé (AS25, AS32).
- [x] Quatre paramètres avec leurs bornes ; valeur hors bornes refusée avec un message qui donne les bornes ; délai approfondi jamais inférieur au délai rapide (AS32).
- [x] Effet d'une modification : demandes suivantes pour le parallélisme ; demandes qui passent En cours ensuite pour les délais ; demandes créées ou passant En cours ensuite pour le plafond (AS5, AS20, AS32).
- [x] Chiffres sur les 30 derniers jours et depuis le début : demandes par statut, par usage et par mode ; durée moyenne de traitement par mode ; attente moyenne dans la file ; échecs par raison ; demandes En attente et En cours en ce moment (AS33).
- [x] Jamais par personne ni par initiative ; calculés sur les demandes conservées seulement (AS34).
- [x] Administrateur : paramètres et chiffres seulement ; section de `scripts/roles/` qui le vérifie (AS40).

## Commentaires

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Onglet « Assistant »** de l'administration, après « Pièces jointes ». Sans assistant installé, l'onglet n'apparaît pas, l'adresse `/admin/assistant` ouvre « Comptes », et les routes de l'API n'existent pas.
- **Paramètres**, dans un seul formulaire avec un bouton « Enregistrer ». Chaque champ indique :
  - ses bornes et sa valeur de départ ;
  - l'effet d'une modification, repris de la colonne de AS32 : « Vaut pour les demandes suivantes. », « Vaut pour les demandes qui passent En cours ensuite. », « Vaut pour les demandes créées ou passant En cours ensuite. ».
- **Refus d'une valeur.** Le message donne les bornes : « Demandes traitées en même temps : saisissez un nombre entier entre 1 et 10. ». Plusieurs champs faux donnent plusieurs messages.
- **Délai approfondi plus court que le délai rapide.** Il est refusé : « Le délai de la réponse approfondie ne peut pas être inférieur à celui de la réponse rapide (30 minutes). ». Deux délais égaux sont acceptés.
- **Effet d'une modification.** Le traitement de fond relisait déjà les paramètres à chaque passage (ticket 12) :
  - le parallélisme vaut pour les demandes suivantes ; le baisser n'arrête aucune demande En cours ;
  - le délai est noté sur la demande au passage En cours : une demande déjà En cours garde le sien ;
  - le plafond est contrôlé à la création et au passage En cours.
- **Chiffres globaux**, sous les paramètres :
  - « En ce moment » : demandes En attente et En cours ;
  - un tableau à deux colonnes, « 30 derniers jours » et « Depuis le début », avec les lignes suivantes :
    - demandes en tout ;
    - par statut, par usage et par mode de réponse ;
    - durée moyenne de traitement par mode ;
    - attente moyenne dans la file ;
    - échecs par raison.
  - Les durées s'écrivent « 3 min 12 s », « 1 h 05 min » ou « 45 s », et « — » sans demande mesurée.
- **Confidentialité.** La base ne livre à l'administrateur que des nombres regroupés par période, statut, usage, mode et raison d'échec (migration 0047). Elle ne livre ni demande, ni auteur, ni initiative.
  - Une demande effacée, ou supprimée avec son initiative, ne compte plus.
  - L'administrateur ne lit toujours aucune demande.
- **ADR-0025 proposé** (`docs/adr/0025-chiffres-de-l-assistant-pour-l-administrateur.md`). L'ADR-0024 demandait un examen propre pour ces chiffres, qui comptent des demandes hors appartenance.

**Limites.**
- **Refus par l'API.** Une valeur hors bornes envoyée directement à l'API reçoit un refus sans les bornes. L'écran, lui, donne toujours les bornes.
- **Écran non vérifié dans le navigateur** pendant cette session.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 535 tests `shared` (dont 7 nouveaux : bornes, délais, calcul des chiffres), 2 tests web, 30 tests du traitement de fond ;
  - `scripts/tester-roles.sh`, avec la nouvelle section 35 et ses 10 contrôles :
    - par l'API : les non-administrateurs n'ont ni paramètres ni chiffres ;
    - par l'API : refus hors bornes, non entier, absent, ou délai approfondi inférieur au délai rapide ;
    - par l'API : bornes basses et hautes acceptées ; chiffres sans personne ni initiative ;
    - en base : réglage par la fonction seulement, par l'administrateur seulement, dans les bornes ;
    - en base : une demande compte sans être lisible par l'administrateur ; effacée, elle ne compte plus.
  - La section relit vos paramètres au début et les remet à la fin.
- Image Docker reconstruite.

**Questions à la responsable fonctionnelle.**
1. **Période « 30 derniers jours ».** Une demande y compte si elle a été **créée** dans les 30 derniers jours. Une demande créée il y a 31 jours et terminée hier n'y compte pas. D'accord ?
2. **Attente moyenne dans la file.** Elle porte sur les demandes passées En cours. Une demande Échouée dès sa prise en charge n'y compte pas, car elle n'est jamais passée En cours : données trop volumineuses, élément disparu ou qui ne convient plus, envoi refusé par Hermes. D'accord ?
3. **Durée moyenne de traitement.** Elle porte sur toute demande passée En cours puis terminée, qu'elle soit Répondue, Échouée (délai dépassé compris) ou Annulée en cours. Les délais dépassés tirent donc la moyenne vers le haut. Faut-il ne garder que les demandes Répondues ?
4. **Par usage et par mode.** Ce sont deux listes séparées, sans tableau croisé usage × mode. D'accord ?
5. **Textes de l'onglet.** Le ticket 08 n'en donne pas : je les ai rédigés, en français et en anglais (`shared/src/i18n.ts`, clés `admin.assistant…`). À relire, en particulier :
   - le texte d'introduction ;
   - les indications « Vaut pour… » ;
   - la mention sous « Chiffres globaux » : « Jamais par personne ni par initiative. Calculés sur les demandes conservées… ».
6. **ADR-0025** (proposé) : à valider.

**Réponses de la responsable (29.11.2026).**
1. Une demande compte dans les 30 derniers jours si elle a été créée dans cette période.
2. L'attente moyenne porte sur les demandes passées En cours ; une demande Échouée dès sa prise en charge n'y compte pas.
3. **La durée moyenne de traitement ne porte que sur les demandes Répondues.** Les Échouées (délai dépassé compris) et les Annulées en cours en sortent. Modifié après validation : calcul dans `shared/src/assistant-admin.ts`, test ajouté. L'indication de la ligne dit désormais « demandes Répondues, du passage En cours à la fin ».
4. Les demandes par usage et par mode forment deux listes séparées.
5. Les textes de l'onglet, en français et en anglais, sont acceptés.
6. L'ADR-0025 est accepté.
