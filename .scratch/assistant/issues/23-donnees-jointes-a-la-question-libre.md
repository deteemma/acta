# 23: Joindre des données à une question libre

**What to build:** Pour la question libre, l'auteur peut joindre, à chaque demande, de zéro à deux pages et l'initiative en bloc, comme pour « Relire une page ». Sans rien joindre, la question libre reste celle d'aujourd'hui.

**Blocked by:** 22 — Transmettre l'initiative, ou seulement la page

**Status:** done (validé par la responsable fonctionnelle le 30.11.2026)

Règles : [spécification](../spec.md) AS11 et AS42. Décisions prises avec la responsable fonctionnelle le 30.11.2026, en quatre séries de questions (synthèse ci-dessous). Pas de nouvel ADR : la décision se défait facilement et reste dans le cadre de l'ADR-0022 (ACTA assemble elle-même les données).

## Décisions du 30.11.2026

1. **Ce qui peut être joint** : deux choix indépendants, soit quatre combinaisons, « rien » compris :
   - des **pages**, de zéro à deux ;
   - **l'initiative**, en bloc, par la case « Transmettre l'initiative ».
2. **Case** : **décochée** à chaque nouvelle demande, état non mémorisé d'une demande à l'autre.
3. **Pages** : seul leur contenu est transmis, dans leur dernier enregistrement, comme pour Relire une page. Aucun élément lié n'est ajouté.
4. **Initiative cochée** : la partie commune et les faits calculés (ticket 07), **sans le référentiel BABOK**.
5. **Point de départ et rangement** :
   - posée depuis l'en-tête d'une page, cette page est déjà choisie, et l'auteur peut l'enlever. La demande se range dans l'onglet « Assistant » de cette page ;
   - posée ailleurs, elle se range sur l'initiative, même avec des pages jointes.
6. **Fil de l'assistant** : la case seule, sans choix de pages. Pour joindre une page, on passe par la fenêtre de dialogue.
7. **En-tête de l'avis et signal** :
   - rien de transmis : comme aujourd'hui, « Réponse établie sans lire votre initiative » ;
   - des pages ou l'initiative transmises : l'en-tête de lecture habituel, avec sa date. Le signal « L'initiative a changé depuis cet avis » (AS19) ne compte que ce qui a été transmis : les pages jointes et, si elle est partie, la partie commune.
8. **Instructions générales** :
   - avec l'initiative, avec ou sans pages : celles des usages qui lisent l'initiative (AS28), ligne des faits calculés comprise ;
   - pages seules : les mêmes, la ligne des faits calculés étant remplacée par « Seules les pages choisies te sont transmises, pas le reste de l'initiative : ne suppose rien de ses besoins, de ses exigences ni de ses tickets. » ;
   - rien : celles de la question libre, inchangées.
   
   Ordre du message : données lues, puis `<question>…</question>`, puis la consigne de mise en forme. Textes anglais traduits fidèlement, à relire par la responsable.
9. **Encadré « Ce qui sera transmis » et rubrique « Données lues »** : ils suivent le choix en direct.
   - Par page jointe : « Le contenu de la page PG-004, dans son dernier enregistrement ».
   - Case cochée : les lignes actuelles de la partie commune.
   - Case décochée : « L'initiative : fiche, parties prenantes, besoins, exigences, tickets, actions suggérées, liste des pages, faits calculés » sous « Non transmis ».
   - Rien de joint : l'encadré actuel de la question libre.
10. **Plafond** (AS20) : « Trop de données pour cette question : joignez moins de pages, des pages plus courtes, ou ne transmettez pas l'initiative. », ajusté :
    - la partie sur les pages n'apparaît que s'il y en a ;
    - « ou ne transmettez pas l'initiative » n'apparaît que si la case est cochée.
11. **Page jointe supprimée** :
    - avant la lecture : Échouée, « l'élément choisi n'existe plus » (AS17) ;
    - après l'avis : « Reposer en précisant » et « Reposer la question » restent proposés, et la page disparue n'est plus pré-choisie.
    
    Sinon, « Reposer » reprend la case et les pages, modifiables.
12. **Chiffres de l'administration** : toujours sous l'usage « Question libre », sans distinction (AS33).
13. **Textes de la fenêtre** : sous le champ de la question, « Pages à joindre (facultatif) », jusqu'à deux pages, puis la case « Transmettre l'initiative » avec l'aide « Fiche, parties prenantes, besoins, exigences, tickets, actions suggérées, liste des pages et faits calculés. Décochée, l'assistant ne lit que les pages jointes, ou rien si vous n'en joignez pas. ». Dans le fil : « … Décochée, l'assistant ne lit rien de votre initiative. »
14. **Mise en garde et phrase de nature** : pas de mise en garde propre à la question libre, même avec des pages ; phrase de nature inchangée.

## À faire

- [x] Fenêtre : choix de zéro à deux pages et case décochée, avec leur aide ; page pré-choisie depuis l'en-tête d'une page.
- [x] Fil : case seule, avec son aide.
- [x] Choix enregistré avec la demande (pages jointes, case), contrôlé par la base : au plus deux pages pour la question libre ; case décochée par défaut pour cet usage, et la contrainte de la migration 0048 élargie.
- [x] Rangement sur la page d'origine, sinon sur l'initiative.
- [x] Données lues selon les quatre combinaisons, sans référentiel BABOK.
- [x] Instructions selon les trois cas, en français et en anglais.
- [x] Encadré, « Données lues », en-tête de l'avis et signal de changement selon ce qui a été transmis.
- [x] Message du plafond ajusté ; échec sur page supprimée ; « Reposer » reprend le choix.
- [x] Tests `shared`, traitement de fond, `scripts/tester-roles.sh` ; image Docker reconstruite.

## Commentaires

### 30.11.2026 — Réalisation

**Ce qui a été construit.**
- **Fenêtre** :
  - depuis une page, la question libre s'ajoute aux deux usages sur une page, et la page est déjà jointe ;
  - depuis l'initiative ou le tableau de bord, on choisit les pages parmi celles de l'initiative ;
  - sous la question, deux listes « Pages à joindre (facultatif) », puis la case décochée et son aide ;
  - l'encadré « Ce qui sera transmis » suit le choix en direct.
- **Fil** : la case seule, avec l'aide « … Décochée, l'assistant ne lit rien de votre initiative. »
- **Base, migration 0049** (seconde barrière) :
  - la question libre peut ne pas transmettre l'initiative ;
  - de zéro à deux pages distinctes de l'initiative, leurs références écrites par la base ;
  - nouvelle colonne `placed_on_page`, vraie seulement pour une question libre avec au moins une page, figée après la création ;
  - les questions libres déjà posées sont marquées « initiative non transmise », ce qu'elles ont toujours été.
- **Rangement** : posée depuis une page restée jointe, la demande se range sur cette page (onglet, compteur des avis non lus). Si l'auteur enlève cette page, ou pose la question ailleurs, elle se range sur l'initiative.
- **Données lues** : contenu seul des pages jointes, et partie commune avec les faits calculés si la case est cochée ; jamais le référentiel BABOK.
- **Instructions** : les trois cas du point 8.
- **Avis** : en-tête de lecture, rubrique « Données lues » et signal de changement dès que quelque chose a été transmis ; sinon, comme avant.
- **Plafond** : un des trois messages du point 10, selon ce qui est joint.
- **Reposer** : reprend la question, la case et les pages encore présentes, et reste proposé même si une page jointe a disparu.
- **Permissions** : `scripts/roles/34`, deux contrôles (API et base).

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - 546 tests `shared`, 35 tests du traitement de fond, 2 tests web ;
  - `scripts/tester-roles.sh` : tous les contrôles.
- Image Docker reconstruite, migration 0049 appliquée.
- Pas d'essai dans le navigateur ni avec le vrai Hermes.

**Questions à la responsable fonctionnelle.**
1. **Avertissement de la question libre** : « Pour une question libre, l'assistant ne lit pas votre initiative : il ne connaît ni ses besoins, ni ses exigences, ni ses pages… » devient faux dès que l'on joint quelque chose. Je ne l'affiche que si rien n'est joint. Cela vous convient-il ?
2. **Aide de l'usage dans la liste** : « Une question générale, sans lire votre initiative. » reste inchangée. C'est vrai par défaut, mais plus toujours. Faut-il la reformuler, par exemple « Une question générale ; vous pouvez y joindre des pages ou l'initiative. » ?
3. **Une seule page jointe** : pour les instructions générales, j'ai repris la phrase au singulier déjà validée pour Relire une page (« Seule la page choisie t'est transmise… »). Le texte au pluriel du point 8 ne sert que pour deux pages. D'accord ?
4. **Dernier avis du tableau de bord** : la question libre n'y figure toujours pas, même avec l'initiative jointe (décision du 29.11.2026). Faut-il l'y faire figurer quand elle a lu l'initiative ?
5. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) : la liste des pages, les deux aides de la case, les trois messages du plafond et les instructions pour deux pages.

**Réponses de la responsable (30.11.2026).**
1. Avertissement affiché seulement sans rien de joint : accepté.
2. Aide de l'usage reformulée. Fait : « Une question générale ; vous pouvez y joindre des pages ou l'initiative. » (en anglais « A general question; you can attach pages or the initiative to it. »).
3. Phrase au singulier pour une seule page : acceptée, mais **jamais de tutoiement, que du vouvoiement**. Fait : toutes les instructions françaises au modèle passent au vouvoiement (« Vous êtes l'assistant d'ACTA… », « Relisez la page… », « Mettez en forme votre réponse… »), spécification AS28 et AS29 comprises, avec leurs tests.
4. Dernier avis du tableau de bord : une question libre y figure quand l'initiative lui a été jointe. Fait, avec son test.
5. Traduction anglaise : acceptée.
