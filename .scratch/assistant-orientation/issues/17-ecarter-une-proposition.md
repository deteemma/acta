# 17: Écarter une proposition

**What to build:** Sur une carte de l'avis d'orientation, « Écarter » grise la carte et la marque « Écartée par {nom}, {date} », visible de tous ceux qui voient l'avis ; « Revenir sur ce choix » l'annule. ACTA tient la liste des propositions écartées de l'initiative et la transmet aux avis suivants pour qu'elles ne soient pas reproposées.

**Blocked by:** 16 — Retenir une proposition

**Status:** done (validé par la responsable fonctionnelle le 25.12.2026, sur acta.localhost)

Règles : [spécification](../spec.md) AO28 à AO31, AO8 (écarter n'est pas un changement), AO13 (liste transmise), AO57, AO58 ; [ticket 01](01-contenu-propose-par-l-assistant.md), point 12. Aspect et textes : ticket 07, point 7.

- [x] « Écarter » : carte grisée, « Écartée par vous, aujourd'hui » pour soi, « Écartée par {nom}, le {date} » pour les autres ; « Revenir sur ce choix » (AO28).
- [x] Même droit que pour retenir ; lecteur et initiative archivée : ni « Écarter » ni « Revenir sur ce choix » (AO29).
- [x] Liste des écartées de l'initiative (sorte et titre), sans limite ; « Revenir sur ce choix » en retire la proposition (AO31).
- [x] Liste envoyée à chaque nouvel avis avec la consigne de ne pas les reproposer (AO13, AO31) ; marques disparues avec l'avis remplacé, liste gardée (AO30).
- [x] Écarter ou revenir sur ce choix ne déclenche pas de nouvel avis (AO8).
- [x] RLS et `shared/src/roles.ts` ; section de `scripts/roles/` (AO57, AO58).
- [x] Textes en français et en anglais.
- [x] Validation à la main : écarter, revenir sur ce choix, vue d'un autre membre, liste présente dans les données de l'avis suivant.

## Commentaires

**Réalisation (24.12.2026)**, branche `assistant-orientation-17`, en attente de validation.

- Migration 0063 : table des propositions écartées (avis, place, sorte, titre, version du guide, qui, quand). Elle forme à la fois les marques de l'avis en vigueur et la liste des écartées de l'initiative : quand un nouvel avis remplace l'ancien, les lignes restent (la liste), mais l'écran ne montre que celles de l'avis en vigueur (AO30). « Revenir sur ce choix » efface la ligne, donc la retire de la liste (AO31).
- Deux routes, « Écarter » et « Revenir sur ce choix », sur l'avis ; droit `rejectProposal` dans `shared/src/roles.ts`, plus `canRejectProposal` (le droit de retenir, par sorte). La base vérifie la même chose (RLS) et que la proposition est bien celle de l'avis en vigueur (sorte, titre).
- La liste est envoyée au modèle après les données, avant la consigne de forme : « Propositions écartées par les membres de l'initiative : ne les reproposez pas. », puis une ligne par proposition (« - Risque : Amende »). Une proposition écartée dans deux avis successifs n'y figure qu'une fois. Sans proposition écartée, rien n'est ajouté. Le texte du guide ne change pas (version inchangée, AO51).
- Écarter ou revenir sur ce choix ne touche à rien de ce que lit l'avis : pas de nouvel avis (AO8), vérifié par la section 45.
- Carte écartée : grisée, « Écartée par vous, aujourd'hui » ou « Écartée par {nom}, le {date} », et le lien « Revenir sur ce choix » pour qui en a le droit ; ni « Retenir » ni « Écarter ».
- **Points d'interprétation, confirmés par la responsable fonctionnelle le 24.12.2026** (reportés dans la spécification, AO28) :
  1. Une proposition écartée ne se retient pas tant qu'on n'est pas revenu sur ce choix ; une proposition retenue ne s'écarte pas. Si un autre membre l'écarte pendant que le formulaire est ouvert, l'enregistrement est refusé : « Cette proposition a été écartée : revenez sur ce choix pour la retenir. » (texte proposé).
  2. Pour soi, « Écartée par vous, aujourd'hui » le jour même ; un autre jour, « Écartée par vous, le {date} » (la spécification ne donne que « aujourd'hui »).
  3. N'importe quel propriétaire ou contributeur peut revenir sur le choix d'un autre (même droit que pour écarter).
  4. Anglais : « Dismiss », « Dismissed by you, today », « Dismissed by {name} on {date} », « Undo » (texte de la maquette).
- Vérifications : `pnpm lint`, `pnpm typecheck`, `pnpm test` (shared, api, web), `scripts/tester-roles.sh` (section 45), avec `OLLAMA_URL` vers le modèle du serveur par le tunnel pour que les routes de l'avis existent. Aucun nouvel avis n'a été produit par le vrai modèle avec une liste d'écartées : le passage de nuit du jour avait déjà eu lieu ; l'envoi de la liste est couvert par les tests unitaires et le test du traitement de fond.

**Revue (24.12.2026)**, normes et spécification :

- Corrigé : « Revenir sur ce choix » retire la proposition de toute la liste des écartées, y compris là où un avis précédent l'avait déjà écartée (même sorte, même titre, sans tenir compte des majuscules) ; migration 0064 pour la seconde barrière ; vérifié par la section 45.
- Corrigé : la règle « retenir et écarter s'excluent » (point 1) est écrite une seule fois dans `shared` (`retainRefusal`, `rejectRefusal`), utilisée par l'API et l'écran ; remise au glossaire une fois confirmée.
- Corrigé : anglais « Dismissed by you, today », comme dans la maquette ; noms harmonisés (`undoReject`, `undoRejectProposal`) ; verrou et refus communs aux deux services dans `proposal-choice.ts`.
- Laissé tel quel : le mot anglais « Dismiss » est aussi celui d'« Écarter une suggestion » ; il vient de la maquette (AO59).

## Compte rendu (25.12.2026)

**Points d'interprétation** : les quatre confirmés le 24.12.2026, reportés dans la spécification (AO28) et le glossaire.

**Essai local**, avec le modèle du serveur par le tunnel (`OLLAMA_URL` ajoutée puis retirée) : avis de NAV611 relancé à la main (travail de la nuit remis en file). Premier avis : partie prenante « Sponsor », Action « Établir le cadre de gouvernance », Risque « Risque de clôture précipitée ». La responsable a écarté le Risque, est revenue sur ce choix, a regardé la carte avec un autre membre. Avis relancé : données lues après le choix, deux propositions seulement (« Sponsor », « Définir le cadre de gouvernance ») ; le Risque n'est pas reproposé ; la marque a disparu avec l'avis remplacé, le Risque reste dans la liste des écartées.

**Non vu** : le message envoyé au modèle n'est pas enregistré ; la place de la liste dans ce message est vérifiée par les tests unitaires et le test du traitement de fond.
