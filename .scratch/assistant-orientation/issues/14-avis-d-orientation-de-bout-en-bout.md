# 14: L'avis d'orientation de bout en bout

**What to build:** Chaque nuit, ACTA produit par un appel direct d'Ollama un avis d'orientation pour chaque initiative non archivée qui a changé depuis son dernier avis réussi, et l'affiche dans l'onglet « Actions suggérées » du Parcours, visible de tous les membres. Les propositions apparaissent en cartes, sans « Retenir » ni « Écarter » (tickets 16 et 17). L'heure vient du fichier (02:00 par défaut), avec une seule tentative ; les relances et les échecs détaillés arrivent au ticket 15, les réglages par l'administrateur au ticket 21.

**Blocked by:** 12 — Vérifications sur Ollama

**Status:** ready-for-agent

Règles : [spécification](../spec.md) AO1 à AO4, AO7 à AO9, AO11 à AO20, AO23, AO24, AO57 (lecture de l'avis), AO58 (avis) ; ADR-0034, points 1 à 4 et 8 à 10 ; ADR-0035 ; ADR-0036. Schéma de la réponse et note technique sur le délai d'appel : [ticket 12](12-verifications-sur-ollama.md), compte rendu, point 5. Aspect et textes : variante C de la maquette (ticket 07, points 1 à 5 et 8). Guide : celui du ticket 13 s'il est validé, sinon le guide d'essai de `mesures-06/` en attendant.

- [x] L'API appelle Ollama directement (`OLLAMA_URL`), Rapide, contexte inscrit dans le modèle (131 072 tokens aujourd'hui, ADR-0036), modèle du Réglage d'installation (AO1 à AO3) ; l'API rejoint le réseau `assistant-modele` dans `compose.yaml` (ADR-0035, point 6).
- [x] Rien de nouveau sans assistant installé ou sans `OLLAMA_URL` ; le premier lot reste inchangé (AO4).
- [x] Passage de nuit à l'heure de `ORIENTATION_NIGHTLY_TIME` (02:00 si absente, vide ou hors bornes), heure du serveur ; une initiative changée depuis son dernier avis réussi, ou sans avis, est mise en file ; jamais une initiative archivée ; un avis par nuit au plus (AO7).
- [x] Changement au sens d'AO8 (retenir une proposition compris, écarter non).
- [x] Les demandes, tours et conclusions passent avant les avis ; un avis en cours se termine ; parallélisme d'AS32 (AO9).
- [x] Lecture comme un lecteur, rien de personnel ; données d'AO12 (partie commune, BABOK, thèmes, faits calculés avec retards) ; message d'AO13 ; langue du premier propriétaire actif (AO11 à AO14).
- [x] Réponse structurée selon le ticket 12 ; forme inexploitable ou thème hors de 1 à 8 : échec « l'assistant n'a pas pu répondre » (AO15, AO17).
- [x] Un seul avis gardé, le dernier réussi, avec sa date de lecture et la version du guide ; ni effaçable ni lisible par l'administrateur non membre (AO16).
- [x] Doublon d'une action suggérée retiré ; valeurs inexploitables laissées vides ; proposition sans sorte ou sans titre non montrée (AO23, AO24).
- [x] Affichage dans « Actions suggérées » : en-tête et date de lecture, « Où en est l'initiative », « Le thème sur lequel travailler » avec « Ouvrir ce thème » (« Être questionné » arrive au ticket 18), tableau « Ce qui est à faire » suivi des actions suggérées R1 à R15, « Ce que l'assistant propose » en cartes, phrase de nature (AO18).
- [x] « L'initiative a changé depuis cet avis. » et « Un nouvel avis sera préparé la nuit prochaine. » (AO19).
- [x] Sans avis : actions suggérées seules ; dernier avis des demandes retiré de l'onglet (TH17) ; rappel « Désigné par l'assistant » et raison sur l'écran du thème désigné (AO20).
- [x] RLS et `shared/src/roles.ts` : lecture par tout membre, écriture par le traitement de fond seulement ; section de `scripts/roles/` : lecteur lit, non-membre et administrateur non membre ne lisent pas, aucune demande à l'assistant n'entre dans les données de l'avis (AO57, AO58).
- [x] Textes en français et en anglais (AO59).
- [ ] Validation à la main sur acta.localhost : passage de nuit déclenché à une heure proche, avis d'une initiative fictive, vue d'un lecteur.

## Décisions de la responsable fonctionnelle (19.12.2026)

1. **Fuseau** : heure suisse, réglable (`APP_TIMEZONE`, `Europe/Zurich` par défaut). La date du jour des retards et des actions suggérées suit aussi ce fuseau.
2. **Passage manqué** (ACTA arrêté à l'heure prévue) : rattrapé au redémarrage le même jour, derrière les demandes des BA.
3. **« Lu cette nuit »** : seulement si l'initiative a été lue le jour même entre 00:00 et 06:00 ; sinon « Lu le {date} à {heure} ».
4. **Points de test** : règles communes (`shared/`), traitement de fond avec Ollama simulé, appel d'Ollama contre un petit serveur local, permissions (`scripts/roles/`). Écrans et qualité des avis : à la main.

Les points 1 à 3 sont reportés dans la spécification (AO7, AO18).

## Compte rendu (19.12.2026)

**Essai local** : Ollama n'est pas installé sur le PC. Un remplaçant a rejoué une réponse du ticket 12 pour une initiative fictive (DEMOSIN) et refusé les autres. Le passage s'est lancé seul, a traité les initiatives une à une, a enregistré l'avis de DEMOSIN et laissé les autres sans avis. Les données reçues suivent AO12, sans élément personnel. L'avis, la mention « a changé » et le rappel sur le thème désigné ont été vus en lectrice, sur grand écran ; l'avis l'a été en français et en anglais.

**Non vérifié** : un avis écrit par le vrai modèle à travers ACTA, sa qualité, l'affichage sur écran étroit, et l'ouverture du tunnel vers Ollama par `scripts/ouvrir-acces-assistant.sh`.

**Contrôles** : tests `shared` (726), `api` (71) et `web` (2), types et lint réussis ; permissions réussies avec et sans `OLLAMA_URL` (sans elle, la route de l'avis n'existe pas, AO4).

**Défauts trouvés et corrigés**
- Les actions suggérées étaient transmises sans leur clé (« R2 », « R14:5 ») : l'assistant ne pouvait pas les citer. Corrigé pour l'avis seulement ; les demandes du premier lot sont inchangées.
- Tests de permissions : environ une exécution sur 36, deux sections prenaient le même code d'initiative et la section des scénarios échouait. Défaut antérieur au ticket, reproduit puis corrigé dans `scripts/roles/commun.mjs`.

**À savoir au déploiement** : si la mise en service a lieu après l'heure du passage, ACTA examine aussitôt toutes les initiatives (conséquence de la décision 2). Noté dans `INSTALL.md`.

**Laissé aux tickets suivants** : guide définitif (13 ; version provisoire `0-essai` en attendant), relances, plafond et échecs détaillés (15), « Retenir » (16), « Écarter » (17), « Être questionné » (18), réglages de l'administrateur (21).
