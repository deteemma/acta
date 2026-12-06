# 04: API : statut de départ et refus « action supprimée »

**What to build:** L'API accepte un statut à la création d'une action, et distingue, pour une modification, une action supprimée d'une initiative inaccessible. Le téléphone pourra ainsi envoyer le « Statut de départ » et afficher « Cette action a été supprimée. »

**Blocked by:** None (can start immediately)

**Status:** done (validé par la responsable fonctionnelle le 06.12.2026, avec l'historique qui ne retient que la création)

Règles : [spécification](../spec.md) HL47, HL51, HL56, « Décisions d'implémentation » et « Décisions de test ».

- [x] La création d'une action accepte un statut facultatif, vérifié comme à la modification (statut actif du type Action) ; sans statut, l'action part « À faire », comme aujourd'hui (web et APK 1.6.0 inchangés).
- [x] Modifier une action introuvable dans une initiative dont je suis membre répond 404 avec un code de refus propre ; une initiative introuvable (non-membre, ou supprimée) garde son 404 sans code.
- [x] Le code est reconnu par `@app/shared` comme raison « action supprimée ».
- [x] Nouvelle section de `scripts/tester-roles.sh`, sur le modèle de « Création sans doublon » : modification par propriétaire et contributeur ; refus au lecteur (403) ; refus « initiative archivée » ; 404 avec code pour un membre (action supprimée) ; 404 sans code pour un non-membre ; statut de départ à la création (accepté, refusé s'il est inconnu ou désactivé, « À faire » sans statut).
- [x] Rien d'autre ne change pour le web.
