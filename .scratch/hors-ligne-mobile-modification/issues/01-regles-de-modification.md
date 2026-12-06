# Modifier une action hors ligne : règles

Type: grilling
Status: resolved
Label: wayfinder:grilling

## Question

Quelles règles pour modifier une de ses actions sur le téléphone, avec et sans réseau ?

## Réponse

Décidé avec la responsable fonctionnelle le 06.12.2026 ; toutes les propositions acceptées.

1. **Formulaire** : la fiche d'une action devient modifiable sur le mobile, avec un seul formulaire en ligne et hors ligne. Avec du réseau, la modification part aussitôt ; sans réseau, ou si l'envoi échoue faute de réseau, elle attend sur le téléphone (Q1).
2. **Champs** : statut, échéance, titre et description. Le responsable, l'Epic, la tâche, les techniques et les liens restent sur le web (Q2). Les cinq statuts sont proposés (Q17).
3. **Droits** : fiche modifiable si mon dernier rôle connu dans l'initiative est propriétaire ou contributeur ; lecture seule pour un lecteur (Q15).
4. **Quitter sans enregistrer** : alerte « Modification non enregistrée », comme sur le web (Q21).
5. **Modification concurrente** : seuls les champs changés partent ; le dernier envoi l'emporte, champ par champ ; l'historique garde les deux modifications (Q3).
6. **Modifications successives** : une seule modification en attente par action, avec l'état final (Q4). Elle ne s'abandonne pas : on remet soi-même l'ancienne valeur (Q6).
7. **Création en attente** : elle se corrige avant son envoi, avec le formulaire de la création rapide (initiative, titre, tâche, statut de départ) ; elle part avec les nouvelles valeurs. HL17 est à remplacer (Q5, Q16).
8. **File** : créations et modifications partent dans une seule file, une par une, dans l'ordre de saisie ; le refus de l'une n'arrête pas les suivantes (Q7).
9. **Refus en ligne** : la raison s'affiche dans le formulaire, les valeurs saisies restent, rien n'est gardé en attente (Q19).
10. **Refus au retour du réseau** : la modification est abandonnée, la copie reprend l'état du serveur, et l'avis figure dans la fenêtre de HL23 (Q8), renommée « {n} envoi refusé » / *"{n} item refused"*. Chaque ligne : « {référence} « {titre} » · {initiative} » et sa raison (Q12) :

    | Cas | Texte |
    |---|---|
    | Accès retiré, ou initiative supprimée | « Vous n'avez plus accès à l'initiative {initiative}, ou elle a été supprimée. » (inchangé) |
    | Rôle passé à lecteur | « Vous n'avez plus le droit de modifier les actions de l'initiative {initiative}. » / *"You can no longer edit actions in initiative {initiative}."* |
    | Initiative archivée | « L'initiative {initiative} a été archivée. » (inchangé) |
    | Action supprimée | « Cette action a été supprimée. » / *"This action has been deleted."* |
    | Tout autre refus | « Le serveur a refusé cette modification. » / *"The server refused this change."* |

11. **API** : un code propre pour « action supprimée » ; un membre peut savoir qu'une action a été supprimée (Q11).
12. **Marque** : une action qui porte une modification en attente garde sa référence et reçoit la marque « Modifiée, en attente d'envoi » / *"Changed, waiting to be sent"* (Q13).
13. **Envoi en attente** : terme qui réunit créations et modifications. La pastille, la feuille « Synchronisation » (une ligne par élément, « Création » ou « Modification » devant le titre) et les avertissements parlent de « {n} envoi(s) en attente » (Q14).
14. **Session et utilisateurs** : HL10, HL25, HL26 et HL28 s'appliquent aux modifications comme aux créations (Q22).
15. **Action réattribuée ailleurs** : la modification est acceptée, puis l'action quitte le téléphone au rafraîchissement, sans avis (Q18).
16. **Rafraîchissement** : la copie est remplacée après chaque modification réussie, comme après une création (Q20).
17. **Architecture** : copie locale gardée, file étendue aux modifications, sans PowerSync ; ADR-0032 à proposer (Q9).
18. **Suite** : maquette sur une branche `prototype/`, puis spécification (HL36 et suivantes) avec les cas limites, ADR-0032, tickets et nouvel APK (Q23, Q24).
