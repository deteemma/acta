# Spécification du premier lot hors-ligne

Type: task
Status: claimed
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
