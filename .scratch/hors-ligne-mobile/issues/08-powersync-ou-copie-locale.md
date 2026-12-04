# PowerSync ou copie locale simple pour le premier lot

Type: grilling
Status: resolved
Label: wayfinder:grilling
Blocked by: 01

## Question

L'ADR-0004 du socle impose PowerSync pour le hors-ligne. La responsable a demandé, le 04.12.2026, si cette cible pouvait être remise en question pour ACTA, au vu du périmètre réduit du premier lot : lire mes actions, et en créer de nouvelles. Décider avec elle :

- **(a) PowerSync**, conformément à l'ADR-0004 : réplique synchronisée par le service `powersync`, règles de synchronisation qui reproduisent les permissions (le compte de réplication contourne la RLS), service supplémentaire sur le serveur, application construite hors Expo Go.
- **(b) Copie locale simple** : le téléphone garde la dernière réponse de l'API (« Mes actions », fiches, initiatives) et met en attente les créations, envoyées par l'API au retour du réseau. Les permissions restent celles de l'API, et le serveur n'a aucun service en plus. Ce choix exigerait un nouvel ADR qui remplace l'ADR-0004 pour ACTA, soumis à la responsable.

Faits à établir avant l'échange (travail de l'agent, pas de la responsable) :
- `expo-sqlite` (ou un autre stockage local) est-il disponible dans Expo Go pour le SDK 58 ? Le premier lot pourrait-il rester dans Expo Go avec la voie (b) ?
- avec la voie (b), comment détecter qu'une initiative a été retirée ou archivée, et comment rafraîchir la copie (au démarrage, au retour du réseau, à la demande) ?
- coût d'un passage ultérieur de (b) à (a), si les écritures hors ligne s'élargissent (modifier une action, hors périmètre pour l'instant).

S'appuyer sur [Ce que PowerSync permet pour le périmètre retenu](01-capacites-powersync.md) et [Options pour installer ACTA mobile sans Expo Go](03-options-d-installation.md).

## Réponse

Échange du 04.12.2026 avec la responsable. La décision est consignée dans l'[ADR-0030](../../../docs/adr/0030-hors-ligne-mobile-par-copie-locale.md), validé le même jour.

**Faits établis par l'agent**
- `expo-sqlite`, AsyncStorage et `expo-network` sont inclus dans Expo Go pour le SDK 58 : la copie locale tourne dans Expo Go. Trois réserves :
  - Expo présente Expo Go comme un outil d'apprentissage, pas comme une application pour des utilisateurs finaux ;
  - chaque nouveau SDK oblige à mettre l'application à niveau ;
  - des pertes de données locales ont été signalées lors de changements de SDK anciens (non vérifié pour le SDK 58).
- `/actions/mine` renvoie chaque action avec toute sa fiche : parties prenantes, besoins, exigences, noms des personnes, initiative et son archivage. Remplacer la copie en entier suffit à retirer ce qui n'est plus accessible.
- Passer plus tard à PowerSync obligerait à réécrire la couche de lecture du mobile et à mettre en place tout ce que PowerSync exige. La file des créations, la création sans doublon et les écrans de l'état hors ligne se gardent.
- La connexion n'est gardée qu'en mémoire : relancer l'application sans réseau ramène à l'écran de connexion. Ce point est repris par [Garder la connexion sans réseau](10-connexion-sans-reseau.md).

**Décisions de la responsable**
1. Copie locale simple, sans PowerSync. Elle se teste sur le VPS dès son déploiement, sans changement du serveur.
2. L'ébauche PowerSync est retirée d'ACTA ; le socle n'est pas touché.
3. La copie est rafraîchie :
   - à l'ouverture de l'application, si le réseau est là ;
   - au retour du réseau, après l'envoi des créations en attente ;
   - quand on tire l'écran pour actualiser ;
   - après chaque création réussie.
   
   Aucun rafraîchissement à intervalle régulier.
4. Le téléphone garde toutes mes actions des initiatives non archivées, y compris celles au statut Terminée ou Annulée.
5. La copie n'a pas de durée de validité : seule la date de la dernière synchronisation est affichée.
