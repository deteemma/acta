# 15: Tentatives, indisponibilité et échecs de l'avis d'orientation

**What to build:** Un avis d'orientation qui échoue est relancé selon le nombre de tentatives et le délai entre deux tentatives lus dans le fichier ; à 0 tentative, aucun avis n'est produit. Ollama injoignable, plafond de données et délai maximal sont traités comme pour les demandes.

**Blocked by:** 14 — L'avis d'orientation de bout en bout

**Status:** done

Règles : [spécification](../spec.md) AO5, AO6, AO10, AO19 (mention « nuit prochaine » selon les tentatives), AO53 (variables du fichier ; l'écran d'administration arrive au ticket 21).

- [x] `ORIENTATION_ATTEMPTS` (1 par défaut, de 0 à 3) et `ORIENTATION_RETRY_DELAY_MINUTES` (30 par défaut, de 5 à 180) lus dans le fichier ; absente, vide ou hors bornes : valeur de départ (AO53).
- [x] Au-delà de 1 tentative : relance après le délai, derrière les demandes des BA ; toutes échouées : précédent avis gardé, initiative reprise la nuit suivante (AO10).
- [x] 0 tentative : aucun avis lancé ; avis existants affichés ; « Un nouvel avis sera préparé la nuit prochaine. » n'apparaît plus (AO10, AO19).
- [x] Ollama injoignable avant l'envoi : l'avis reste en file sans consommer de tentative ; coupure après l'envoi : « assistant indisponible », tentative échouée ; réponse vide ou inexploitable : « l'assistant n'a pas pu répondre » (AO5).
- [x] Plafond « Taille maximale des données lues » et « Délai maximal, réponse rapide » d'AS32, pris au début du traitement : « données trop volumineuses », « délai dépassé » (AO6).
- [x] Un passage commencé, un avis en cours et ses relances déjà prévues gardent les valeurs du début (AO53).
- [x] Tests de `shared/` sur le calcul des relances et des bornes.
- [x] Validation à la main : Ollama arrêté pendant un passage, 2 tentatives, 0 tentative.

## Décisions de la responsable fonctionnelle (23.12.2026)

Choix faits par analogie, sans règle écrite, **confirmés tous les cinq** par la responsable fonctionnelle le 23.12.2026 et reportés dans la spécification (AO10) :

1. **« Données trop volumineuses »** compte comme une tentative échouée et part en relance s'il en reste ; la relance relit l'initiative, l'échec se répète si rien n'a changé.
2. **ACTA arrêté pendant un avis** : tentative échouée « assistant indisponible », relance s'il en reste (le ticket 14 faisait échouer l'avis tout de suite).
3. **Une relance relit l'initiative** : l'avis réussi porte la date de lecture de la relance, pas celle du début du passage.
4. **Délai et plafond** : pris au début de chaque tentative (AO6), alors que le nombre de tentatives et le délai entre deux sont ceux du début du passage (AO53).
5. **Relance encore prévue à la nuit suivante** : aucun second avis n'est mis en file ; la relance garde les valeurs de son passage, même si les tentatives sont passées à 0 entre-temps.

## Compte rendu (24.12.2026)

**Validé par la responsable fonctionnelle le 24.12.2026** sur acta.localhost, avec un faux Ollama qui rejouait une réponse valable ou inexploitable (Ollama n'est pas installé sur le PC). Pour chaque essai, le passage de nuit du jour a été effacé de la base locale, avec son accord, afin qu'il se relance.

- **2 tentatives, délai de 5 min** (NAV611, 23.12) : 1ʳᵉ tentative inexploitable à 17:13, relance à 17:18, avis enregistré, lu à 17:18.
- **Ollama arrêté pendant la relance** (DEMOSIN, 24.12) : 1ʳᵉ tentative inexploitable à 15:49 ; faux Ollama arrêté pendant l'appel de la relance à 15:55 : échec définitif « assistant indisponible » ; l'avis du 19.12 est resté affiché, avec les deux mentions d'AO19.
- **Ollama injoignable avant l'envoi** (NAV611 et DEMOSIN, 24.12) : les deux avis sont restés en file sans perdre de tentative ; partis au premier coup dès le retour du faux Ollama (16:13).
- **0 tentative** : « Un nouvel avis sera préparé la nuit prochaine. » n'apparaît plus, « L'initiative a changé depuis cet avis. » reste ; avis existants affichés.
- La file en base a aussi été exercée directement (relance à +5 min, rien avant, échec à la 2ᵉ tentative), sur un passage fictif effacé ensuite.

**Constat en cours d'essai** : modifier la description d'une initiative ne compte pas comme un changement (AO8) : elle ne fait pas partie de la fiche lue par l'assistant (ticket 07 du premier lot de l'assistant). Conforme aux règles, mais à savoir.

**Contrôles** : tests `shared` (769), `api` (94), `web` (2), types, lint et permissions réussis. Revue de code faite : la règle « 0 tentative » recopiée dans l'API est passée dans `shared/` (corrigé).

**Non vérifié** : un vrai modèle derrière ces échecs ; un avis « données trop volumineuses » ou « délai dépassé » à l'écran (couverts par les tests avec Ollama simulé). Aucun écran ne montre les échecs : les chiffres arrivent au ticket 21.

**État local laissé** : API sans adresse d'Ollama, comme avant l'essai ; NAV611 et DEMOSIN portent un avis d'essai (« Avis d'essai du ticket 15 : réponse rejouée par un faux Ollama. »).
