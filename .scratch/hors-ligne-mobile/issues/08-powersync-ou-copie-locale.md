# PowerSync ou copie locale simple pour le premier lot

Type: grilling
Status: claimed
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
