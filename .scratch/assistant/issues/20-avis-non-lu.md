# 20: Avis non lu

**What to build:** L'auteur voit qu'un avis l'attend : compteur global en haut à droite, avec un menu regroupé par initiative, et signaux sur l'initiative.

**Blocked by:** 12 — Faire le point, de bout en bout

**Status:** done (validé par la responsable fonctionnelle le 29.11.2026)

Règles : [spécification](../spec.md) AS23, AS25. Détail au [ticket 08](08-maquette-du-panneau.md), complément du 27.11.2026.

- [x] Avis non lu : demande Répondue ou Échouée que l'auteur n'a pas encore ouverte ; ouvrir la carte la marque comme lue (AS23).
- [x] Compteur global en haut à droite, à part de la cloche des alertes ; il ouvre un menu regroupé par initiative (AS23).
- [x] Signal sous le sélecteur d'initiative et sur l'entrée « Assistant » (AS23).
- [x] Aucun courriel ; rien sans assistant installé (AS23, AS25).
- [x] Une demande que l'auteur ne voit plus (initiative quittée) ne compte pas.

## Commentaires

### 29.11.2026 — Réalisation

**Ce qui a été construit.**
- **Compteur global**, en haut à droite, juste après la cloche des alertes et distinct d'elle : l'icône de l'assistant, avec le nombre d'avis non lus de toutes vos initiatives.
  - Un clic ouvre un menu sans quitter l'écran ; Échap ou un clic à côté le referme.
  - Titre : « 3 avis non lus », « 1 avis non lu » ou « Aucun avis non lu ».
  - Les avis sont regroupés par initiative (code · nom), du plus récent au plus ancien. Chaque ligne donne l'usage et ses éléments, puis « Avis prêt » ou « Échouée : <raison> », puis la date de la demande.
  - Un clic change d'initiative si besoin et ouvre la demande là où elle se range : l'onglet « Assistant » de la page, de l'action ou de l'exigence, sinon le fil de l'initiative. La carte s'ouvre et l'écran défile jusqu'à elle.
- **« N avis non lus » sous le sélecteur d'initiative**, pour l'initiative affichée ; un clic ouvre le fil. Le même nombre apparaît sur l'entrée « Assistant ».
- **Sur les cartes** :
  - dans un onglet « Assistant », un avis non lu reste replié, avec l'étiquette « Avis non lu » ; l'ouvrir le marque comme lu ;
  - dans le fil, la suite d'une demande non lue reste cachée derrière « Lire l'avis » (Répondue) ou « Voir la raison » (Échouée), textes de la maquette ; un clic l'affiche et la marque comme lue.
- **Marquage par la base** (migration 0046) :
  - seul l'auteur, encore membre de l'initiative, marque son avis, initiative archivée comprise ; la base date l'ouverture, une seule fois ;
  - une demande En attente, En cours ou Annulée n'a pas d'avis non lu ;
  - une demande sur une initiative quittée ne compte plus ; elle compte de nouveau si l'auteur y revient.
- **Rien sans assistant installé** : ni compteur, ni signal, et les routes n'existent pas. Aucun courriel.
- Le compteur se relit après chaque demande posée, effacée ou ouverte. Il se relit aussi toutes les 10 secondes tant qu'une de vos demandes attend son avis, et chaque minute sinon.

**Limites.**
- **Avis arrivé pendant que vous regardez la demande.** Si la carte était ouverte sur une demande En attente ou En cours, elle se replie à l'arrivée de l'avis : l'avis ne compte comme lu qu'une fois que vous l'avez ouvert.
- **Initiative quittée.** Le compteur ne l'enlève qu'à sa relecture suivante, dans la minute.

**Vérifications.**
- Passent :
  - `pnpm lint` et `pnpm typecheck` ;
  - `pnpm test` : 528 tests `shared`, 2 tests web, 30 tests du traitement de fond ;
  - `scripts/tester-roles.sh`, avec quatre nouveaux contrôles :
    - en base : l'auteur ouvre son avis Répondu ou Échoué, sur l'initiative archivée ; la base date l'ouverture, une seule fois, et refuse de l'effacer ;
    - en base : rien à ouvrir sur une demande En attente, En cours ou Annulée ; ouvrir ne change rien d'autre ;
    - en base : ni un autre membre, ni l'administrateur, ni le traitement de fond, ni l'auteur parti n'ouvrent l'avis ; parti, l'avis ne compte plus ;
    - par l'API : l'avis non lu figure dans le compteur de son autrice seulement ; elle seule l'ouvre, et il en sort.
- Image Docker reconstruite.
- Non vérifié : l'écran dans le navigateur, faute d'accès au navigateur pendant cette session.

**Questions à la responsable fonctionnelle.**
1. **Demandes déjà terminées avant ce ticket.** Je les ai tenues pour lues, puisque leurs cartes s'affichaient jusqu'ici ouvertes, sans signal. Sinon, toutes vos demandes de validation apparaîtraient d'un coup comme non lues. D'accord ?
2. **Dernier avis du tableau de bord.** La vue d'ensemble montre en entier le dernier avis de l'initiative, même non lu. Je ne l'ai pas fait compter comme une ouverture : seule l'ouverture d'une carte, d'après AS23. L'avis reste donc compté non lu tant que vous n'ouvrez pas sa carte. Préférez-vous que l'afficher sur la vue d'ensemble le marque comme lu ?
3. **Élément supprimé.** Pour une demande dont la page, l'action ou l'exigence d'origine a été supprimée, le menu ouvre le fil de l'initiative, seul endroit où la demande se voit encore. D'accord ?
4. **Lien sous le sélecteur.** « N avis non lus » sous le sélecteur ouvre le fil, comme dans la maquette, même quand l'avis se range sur une page : le fil montre toutes vos demandes. D'accord ?
5. **Traduction anglaise** à relire (`shared/src/i18n.ts`, bloc `en`) : « Unread advice », « No unread advice », « 1 unread advice », « 3 unread advice » (« advice » n'a pas de pluriel en anglais), « Advice ready », « Failed: {reason} », « Read the advice », « See the reason ».

**Réponses de la responsable (29.11.2026).** Les cinq points sont acceptés tels que réalisés :
1. Les demandes terminées avant ce ticket sont tenues pour lues.
2. Le dernier avis montré sur la vue d'ensemble ne le marque pas comme lu : seule l'ouverture de sa carte compte.
3. Quand l'élément d'origine a été supprimé, le menu ouvre le fil de l'initiative.
4. « N avis non lus » sous le sélecteur ouvre le fil.
5. La traduction anglaise est relue et acceptée.
