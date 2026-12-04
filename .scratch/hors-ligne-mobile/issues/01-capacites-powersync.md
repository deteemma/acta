# Ce que PowerSync permet pour le périmètre retenu

Type: research
Status: open
Label: wayfinder:research

## Question

Avec la version de PowerSync Open Edition épinglée dans `compose.yaml` (`journeyapps/powersync-service:1.27.1`) et le SDK `@powersync/react-native` de `mobile/package.json`, comment obtenir le périmètre fixé sur la [carte](../map.md) ? Établir les faits suivants, à partir de la documentation officielle et du dépôt de PowerSync :

1. **Sélection des données** : les règles de synchronisation (ou les *sync streams*, si cette version les propose) peuvent-elles exprimer « les actions dont je suis responsable, hors initiatives archivées, dans les initiatives dont je suis membre » ? Peuvent-elles aussi exprimer les éléments liés de la fiche : parties prenantes, besoins et exigences rattachés, noms des membres ? Quelles limites (jointures, sous-requêtes, paramètres) et quels contournements ?
2. **Retrait** : quand je perds l'accès à une initiative, quand elle est archivée ou quand l'action change de responsable, les données quittent-elles le téléphone à la synchronisation suivante ? Le retrait vaut-il aussi pour une suppression ?
3. **Déconnexion** : comment effacer toute la réplique locale (par exemple `disconnectAndClear`) ? Que deviennent les écritures en attente non encore remontées ?
4. **Création hors ligne** : identifiant créé sur le téléphone, puis envoi par `uploadData` vers l'API. Comment afficher l'action avant que le serveur lui attribue sa référence (A-nn) ? Comment le refus (4xx) et la remontée de la version serveur se passent-ils ?
5. **Permissions** : le compte `<app>_powersync` a BYPASSRLS. Quelles pratiques recommandées pour que les règles reproduisent fidèlement les permissions, et comment les tester ?
6. **Prérequis** : `wal_level=logical` et publication sur PostgreSQL, mémoire nécessaire, effets d'une montée de version du service ou du SDK.
7. **Contenu riche** : la description d'une action est du JSON Tiptap (ADR-0019). Y a-t-il une limite de taille ou de type de colonne ?
