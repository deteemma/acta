# Spécification du premier lot hors-ligne

Type: task
Status: resolved
Label: wayfinder:task
Blocked by: 04, 05, 06

## Question

Rédiger `.scratch/hors-ligne-mobile/spec.md`, la spécification du premier lot, prête à être découpée en tickets. Elle rassemble les décisions de la carte et passe chaque règle à `docs/agents/cas-limites-du-cadrage.md`. Elle met à jour les deux lignes de `CONTEXT.md` (périmètre, données présentes sur le téléphone) si les tickets précédents les ont précisées. Elle propose un ADR si un arbitrage le justifie, et le soumet à la responsable avant validation de la spec.

Elle dit aussi ce que `INSTALL.md` et le guide des BA devront expliquer du hors-ligne :
- téléchargement et installation de l'APK hors Play Store ;
- garde de la clé de signature ;
- perte des créations non remontées à la déconnexion ou à la connexion d'un autre utilisateur ;
- reconnexion après 30 jours sans réseau.

Elle inclut le nouvel ADR sur « version x » du mobile, prévu par [Comment ACTA mobile arrive sur les téléphones](04-distribution-de-l-application.md).

## Réponse

Spécification rédigée le 04.12.2026 : [spec.md](../spec.md), règles HL1 à HL35. La responsable l'a validée le même jour, avec l'[ADR-0031](../../../docs/adr/0031-numero-de-version-du-mobile.md), désormais accepté.

Quatre questions ont été tranchées pendant la rédaction, toutes selon la recommandation :

1. **Refus** : l'API répond « introuvable » aussi bien à un non-membre qu'à une initiative supprimée, pour ne pas révéler l'existence d'une initiative. « Accès retiré » et « initiative supprimée » partagent donc un même texte : « Vous n'avez plus accès à l'initiative {initiative}, ou elle a été supprimée. » / *"You no longer have access to initiative {initiative}, or it has been deleted."* Cela remplace le point 8 du ticket 05.
2. **Numéro de l'APK** : le mobile se compare au numéro du dernier APK publié par le serveur, et non au numéro du serveur. L'APK n'est en effet construit que si le mobile change (ADR-0031).
3. **Initiatives archivées** : leur code et leur nom restent sur le téléphone, marqués « Archivée », sans leurs actions. Le filtre grisé de la maquette reste donc valable. `CONTEXT.md` est corrigé en ce sens.
4. **Guide des BA** : nouveau `docs/guide-mobile.md`.

La spécification ajoute une règle, validée avec elle : une création dont l'identifiant est déjà pris par l'action d'un autre auteur reçoit un refus générique (HL18, HL20).

`CONTEXT.md` renvoie désormais à la spécification. La spécification propose un découpage en sept tickets, à créer au début du chantier de réalisation.
