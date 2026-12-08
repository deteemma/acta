# Cas limites du cadrage

Avant de soumettre une spécification à la responsable fonctionnelle, passer
**chaque règle** à la liste ci-dessous. Un cas qui s'applique et que la
spécification ne tranche pas devient une question, posée pendant le cadrage :
une fois, pour toutes les valeurs ou entités qu'il touche, et non règle par
règle.

| Cas limite | Question à se poser |
|---|---|
| Valeur absente | Que se passe-t-il si la valeur n'est donnée nulle part (fichier, base, saisie) ? |
| Valeur par défaut vide | La source par défaut (`.env`, `compose.yaml`, seed) peut-elle être vide ? Que devient alors chaque action qui y renvoie ? |
| Effacement | Peut-on vider ou supprimer ? Qu'est-ce qui en dépend encore (activation, rattachement, lien) ? |
| Retour en arrière | Annuler, revenir à la valeur précédente ou par défaut : est-ce permis dans chaque état ? |
| Remplacement d'une valeur en service | Qui est touché si la nouvelle valeur est fausse ? Faut-il une confirmation ? |
| Rôles | Chaque rôle (et l'initiative archivée) : voit, modifie, ou rien ? |
| Travail en cours | Une demande ou un traitement déjà lancé garde-t-il l'ancienne valeur ? |
| Procédures existantes | Quelle procédure d'`INSTALL.md` ou quel commentaire de `.env.example` la règle rend-elle fausse ? |
| Information affichée | Dans l'état le plus courant de l'écran (connecté, en ligne, rien à signaler), l'utilisateur atteint-il l'information promise ? |
| Sortie d'un écran | Après ✕, retour, Annuler ou Abandonner, sur quel écran arrive-t-on ? Ce que la maquette montre, la spécification le reprend-elle ? |
| Versions client et serveur | Un client (APK) face à un serveur plus ancien ou plus récent : que voit-il ? Dans quel ordre déployer le serveur, valider et publier le client ? |

Critère de fin : chaque règle de la spécification a été confrontée à chaque
ligne, et chaque cas qui s'applique est tranché dans la spécification ou
figure dans les questions soumises.

Origine : rétrospective du chantier « Réglages d'installation » (04.12.2026),
où le retour à un fichier sans valeur a été demandé trois fois, ticket par
ticket. Les deux dernières lignes viennent de celle du « Hors-ligne mobile »
(06.12.2026) : version invisible une fois connecté, et APK à valider contre une
production qui n'avait pas encore son API. « Sortie d'un écran » vient de celle
du second lot du mobile (08.12.2026) : « Abandonner » ramenait à la fiche dans
la maquette, la spécification ne le disait pas, et le code fermait tout.
