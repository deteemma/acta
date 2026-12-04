# ADR-0031 — Numéro de version de l'application mobile

- **Statut** : accepté (validé par la responsable fonctionnelle le 04.12.2026)
- **Date** : 2026-12-04
- **Complète** : ADR-0028 (sans le modifier ; il exclut le mobile)

## Contexte

Le premier lot hors-ligne distribue ACTA mobile aux BA sous la forme d'un APK
Android. L'APK est construit sur le poste de développement et se télécharge à
une adresse publique du serveur de production
(`.scratch/hors-ligne-mobile/issues/04-distribution-de-l-application.md`).
Chaque nouvelle version se réinstalle par-dessus l'ancienne.

L'ADR-0028 affiche « version x » sur le web, à partir de l'étiquette de
publication (ADR-0009). Il précise que le mobile n'est pas concerné. Or le BA
doit savoir quelle version il a installée, et apprendre qu'une version plus
récente existe.

L'APK n'est construit que si le mobile a changé. Son numéro peut donc être
inférieur à celui du serveur, par exemple un APK 1.6.0 face à un serveur 1.7.0.
Une comparaison avec le numéro du serveur annoncerait alors à tort une nouvelle
version.

Options envisagées :

- **Comparer au numéro du serveur** : annonces erronées dès qu'une version ne
  touche pas le mobile.
- **Construire un APK à chaque déploiement** : les numéros restent alignés,
  mais les BA réinstallent à chaque version, même sans changement.
- **Comparer au numéro du dernier APK publié** : retenu (choix de la
  responsable le 04.12.2026).

## Décision

1. **Numéro de l'APK** : celui de la version publiée par `deployer.sh`
   (ADR-0009) avec laquelle l'APK a été construit et déposé, sans le « v ».
   Il est gravé dans l'APK au moment de sa construction.
2. **Libellé** : « version x », identique en français et en anglais, comme
   l'ADR-0028. Dans Expo Go et sur le poste de développement, il devient
   « version local ».
3. **Emplacement** : dans la partie « Application » de la feuille
   « Synchronisation », et en bas de l'écran de connexion (maquette
   validée : `.scratch/hors-ligne-mobile/issues/06-maquette-etat-hors-ligne.md`).
   Ce n'est pas dans l'en-tête, contrairement au web.
4. **Dernier APK publié** : le serveur expose le numéro du dernier APK déposé.
   Ce numéro est distinct de celui du serveur, qui peut être plus élevé.
5. **Nouvelle version disponible** : quand il a du réseau, le mobile compare
   son numéro au dernier APK publié. Il affiche le message « Une nouvelle
   version d'ACTA est disponible ({v}). », suivi du lien « Télécharger », dans
   un seul cas : le numéro publié est plus élevé que le sien. Le message ne
   bloque rien, et une ancienne version n'est jamais refusée.
6. **Pas de comparaison** dans trois cas :
   - le mobile est en « version local » ;
   - le serveur n'a encore aucun APK publié ;
   - le mobile n'a pas de réseau.

## Conséquences

- Le BA ne réinstalle l'application que si le mobile a changé.
- Le numéro du mobile peut être inférieur à celui du web. C'est normal, et le
  guide des BA (`docs/guide-mobile.md`) l'explique.
- Si l'on redéploie une version plus ancienne du serveur, le dernier APK publié
  reste en place. Aucun message n'invite alors à installer un APK plus ancien.
- Le dépôt de l'APK et de son numéro sur le serveur s'ajoute à la procédure de
  déploiement d'une version qui change le mobile (`INSTALL.md`).

> Rappel : un ADR accepté n'est jamais modifié de sa propre initiative. Pour le
> faire évoluer, on propose un nouvel ADR et on attend une validation explicite.
