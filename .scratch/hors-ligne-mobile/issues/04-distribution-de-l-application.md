# Comment ACTA mobile arrive sur les téléphones

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 03, 08

## Question

[PowerSync ou copie locale simple pour le premier lot](08-powersync-ou-copie-locale.md) a retenu la copie locale, qui tourne dans Expo Go. Mais Expo ne destine pas Expo Go aux utilisateurs finaux : chaque nouveau SDK oblige à mettre l'application à niveau, et les créations en attente risquent d'être perdues à ce moment-là (voir la réponse de ce ticket). Il faut donc choisir entre Expo Go et une application installée, pour les BA et pour les validations de la responsable.

À partir des options établies par [Options pour installer ACTA mobile sans Expo Go](03-options-d-installation.md), décider avec la responsable :

- les systèmes visés par le premier lot (Android seul, ou Android et iPhone) ;
- la façon de construire et de distribuer l'application aux BA (APK, EAS, magasin), et qui s'en charge ;
- la façon de livrer les nouvelles versions, et le lien avec la version du serveur (ADR-0028) ;
- la façon dont la responsable valide les tickets sur téléphone pendant la construction.

## Réponse

Échange du 04.12.2026 avec la responsable.

1. **Systèmes** : le premier lot vise Android seul. L'iPhone fera l'objet d'une décision distincte, quand un utilisateur en aura besoin.
2. **Expo Go ou application installée** : les BA reçoivent une application ACTA installée. Expo Go sert seulement au développement et aux validations de tickets.
3. **Serveur visé** : l'application ne parle qu'au serveur de production actuel. Toute autre installation d'ACTA demanderait sa propre construction et reste hors du premier lot.
4. **Construction et distribution** : l'agent construit l'APK sur le poste Windows de développement, sans compte Expo ni EAS. L'APK se télécharge à une adresse publique du serveur ACTA (par exemple `…/mobile/acta.apk`), que la responsable transmet aux BA. Le BA autorise une fois l'installation hors Play Store. Le test interne Google Play reste une suite possible, si le nombre de BA ou la vérification Android de 2027 le justifie.
5. **Nouvelles versions** : l'APK se réinstalle par-dessus l'ancien, et les créations en attente sont conservées. EAS Update n'est pas retenu. L'APK porte le même numéro que la version publiée par `deployer.sh` (ADR-0009). Il n'est construit que si le mobile a changé.
6. **Numéro affiché** : le mobile affiche « version x ». L'ADR-0028 en exclut aujourd'hui le mobile : un nouvel ADR qui le complète sera proposé à la responsable avec la spécification.
7. **Nouvelle version disponible** : quand il a du réseau, le mobile compare son numéro à celui du serveur. En cas d'écart, il affiche un message non bloquant avec le lien de téléchargement. Une ancienne version n'est jamais bloquée dans le premier lot.
8. **Validations de la responsable** : chaque ticket se valide dans Expo Go, comme aujourd'hui. L'APK installé se valide une fois avant chaque déploiement. Pas de *development build*.
9. **Clé de signature** : elle reste hors du dépôt, sur le poste de développement. La responsable en garde une sauvegarde dans son gestionnaire de mots de passe. Une clé perdue empêche d'installer une mise à jour sans désinstaller, ce qui fait perdre les créations en attente.
10. **Identifiant de paquet** : `fr.socle_eagtasq.acta_mobile`, tiré de `acta-mobile.socle-eagtasq.fr` (domaine inversé, avec un tiret bas à la place de chaque trait d'union, car Android refuse le trait d'union). Il ne change plus une fois l'application distribuée.
