# Remarques de revue écartées du chantier des thèmes

Les revues du chantier des thèmes ont proposé cinq remaniements internes, sans effet pour l'utilisateur. Ils ne sont pas retenus (décision de la responsable fonctionnelle du 12.12.2026).

| Remarque | Pourquoi elle est écartée |
|---|---|
| Regrouper les deux réglages de la personne (repli de « Ce qui est attendu de vous », interrupteur « Bulles d'aide ») dans un sous-objet du DTO et du service des utilisateurs. | Deux booléens ne justifient pas un niveau de plus. |
| Ne plus lire « bulles activées par défaut » dans le web (`me.helpTipsEnabled !== false`), puisque la colonne a déjà cette valeur par défaut. | C'est voulu : un serveur d'avant les thèmes n'envoie pas le champ, et le web doit rester compatible avec lui (ADR-0031). |
| Séparer, dans `FIXED_ENTRIES`, les entrées hors de l'arborescence des nœuds fixes de l'arborescence, et supprimer `fixedEntryHelpTip`, qui ne fait que restreindre le type de `fixedTip`. | Une seule table des textes fixes est plus simple à relire et à tenir à jour. |
| Remplacer le couple ordonné rendu par `initiativeIndicators` (approche, puis Extension Agile) par un objet `{ approach, agileExtension }`. | L'ordre est celui de TH33, et l'état sert aussi de clé des textes. |
| Retirer le champ `hint` de `HelpTip`, qui ne sert qu'aux deux icônes. | Un champ facultatif et utilisé ne coûte rien. |

Si l'un de ces points gêne un jour un changement réel, la question pourra se reposer.

Les revues de code ne rapportent plus ces remarques.

## Demandes précédentes

- [Ticket 17 « Dette de revue du chantier des thèmes »](../.scratch/themes/issues/17-dette-de-revue.md), remarques apparues aux revues des tickets 10, 14 et 15.
