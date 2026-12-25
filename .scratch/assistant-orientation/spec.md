# Spécification — L'assistant qui oriente le BA (web)

Décidée avec la responsable fonctionnelle du 13 au 18.12.2026, au fil de la carte [`map.md`](map.md). Décisions d'architecture : [ADR-0034](../../docs/adr/0034-avis-d-orientation-partage-produit-la-nuit.md) et [ADR-0035](../../docs/adr/0035-acta-appelle-ollama-pour-l-orientation-et-la-seance.md), dont le point 7 est remplacé par l'[ADR-0036](../../docs/adr/0036-contexte-des-appels-directs-celui-du-modele.md) (19.12.2026). Vocabulaire : [`CONTEXT.md`](../../CONTEXT.md), sections « Aide à la décision » et « Parcours de l'initiative ».

**Statut : validée par la responsable fonctionnelle le 18.12.2026, prête à découper en tickets.**

## Objectif

L'assistant aide le BA à **anticiper**. Chaque nuit, il produit pour chaque initiative qui a changé un **avis d'orientation**, visible de tous ses membres : il situe l'initiative dans le Parcours, désigne le thème sur lequel travailler et met en regard ce qui est à faire et ce qu'il propose. À la demande, il conduit avec un BA une **séance de questionnement** sur un thème, par tours, qui se termine par une synthèse et des propositions. Dans les deux cas, il **apporte du contenu comme un BA** : il propose des éléments nouveaux, et c'est le BA qui les retient, par le formulaire de création habituel. L'assistant ne modifie jamais ACTA lui-même.

## Périmètre

Compris :
- le web ;
- l'avis d'orientation et le passage de nuit ;
- les propositions de l'assistant, retenues ou écartées ;
- la séance de questionnement, ses notes et sa conclusion ;
- les deux guides de l'assistant, leurs règles et leur revue ;
- les réglages du passage de nuit et les chiffres de l'administrateur.

Non compris (carte, « Hors périmètre ») :
- le mobile : il ne montre ni avis, ni proposition, ni séance (l'API ajoute des champs sans rien retirer) ;
- le renforcement du serveur ;
- la modification d'un élément existant par une proposition ;
- la réfection d'un avis d'orientation à la demande ;
- les usages du premier lot : « Prochaines étapes », « Faire le point » et les autres demandes restent inchangés, privés, en texte seul, et passent toujours par Hermes.

## Sources des décisions

Chaque décision renvoie au ticket qui en garde le détail. **Lire le ticket avant de coder.** En cas de doute ou de contradiction, s'arrêter et poser la question à la responsable fonctionnelle (`CLAUDE.md`).

| Ticket | Contenu |
|---|---|
| [01 — Contenu proposé](issues/01-contenu-propose-par-l-assistant.md) | sortes, champs, justification, Retenir, Écarter, trace d'origine |
| [02 — Avis d'orientation : déclencheur et contenu](issues/02-avis-d-orientation-declencheur-et-contenu.md) | passage de nuit, changement, tentatives, trois parties, conservation |
| [03 — Capacités de Hermes](issues/03-capacites-de-hermes-pour-un-questionnement.md) | sessions, historique, skills, durées |
| [04 — Visibilité et droits](issues/04-avis-d-orientation-visibilite-et-droits.md) | qui voit, lecture sans auteur, effacement, administrateur |
| [05 — Questionnement : déroulement](issues/05-questionnement-par-tours-deroulement.md) | séance, tours, conclusion, file, mémoire, propositions écartées |
| [06 — Charge du serveur](issues/06-charge-du-serveur.md) | durées mesurées, mode Rapide, données d'une séance |
| [07 — Maquette](issues/07-maquette.md) | écrans et textes |
| [09 — Alternatives à Hermes](issues/09-alternatives-a-hermes-agent.md) | outils comparés |
| [10 — Essai de l'outil d'agent](issues/10-essai-de-l-outil-d-agent.md) | repli avec Ollama direct, notes de séance |
| [11 — Revue du guide](issues/11-revue-du-skill-de-questionnement.md) | Guide de l'assistant, version, revue, chiffres |
| [08 — Spécification](issues/08-rediger-la-specification.md) | décisions du 18.12.2026 (questions Q1 à Q10 ci-dessous) |

Quand deux tickets se contredisent, le plus récent l'emporte : le ticket 06 remplace le mode Approfondie du ticket 02 (point 5) et de la conclusion (ticket 05, point 7) ; le ticket 10 remplace la session tenue par l'outil d'agent (ticket 05, points 11, 13, 14 et 15 pour ce qui touche à l'outil).

Maquette de référence : branche jetable `prototype/assistant-orientation` (commit `2ee2810`, à ne pas fusionner), textes dans `web/src/prototype-orientation/data.ts` (`TXT`), variante C pour l'avis, variante B pour la séance.

## Décisions

### Appel du modèle (ADR-0035)

- **AO1** — L'avis d'orientation, les tours et la conclusion d'une séance sont produits par un **appel direct d'Ollama** par l'API d'ACTA, sans Hermes (tickets 10 et Q1). Chaque appel est sans état : ACTA envoie tout ce qu'il faut, à chaque fois ; rien n'est gardé ailleurs que dans la base d'ACTA.
- **AO2** — **Mode Rapide**, sans réflexion du modèle, pour l'avis, les tours et la conclusion (ticket 06, (a) et (b)). Personne ne choisit le mode.
- **AO3** — **Contexte du modèle** : la taille de contexte inscrite dans le modèle (paramètre `num_ctx` lu par `/api/show` d'Ollama), celle qu'Ollama applique aux demandes de Hermes ; 131 072 tokens avec `batiai/gemma4-26b:iq4` ; sans valeur dans le modèle, aucune taille imposée. Ainsi Ollama ne recharge pas le modèle d'un appel à l'autre (ticket 06, constat 8 ; ticket 12 ; ADR-0036, qui remplace les 65 536 tokens de l'ADR-0035, point 7). Le modèle est celui du Réglage d'installation « modèle de l'assistant » (ADR-0029).
- **AO4** — **Conditions** : les nouveautés n'existent que si l'assistant est installé (AS25 : adresse et clé de Hermes) **et** que l'adresse d'Ollama est donnée à l'API (`OLLAMA_URL`). Sinon, ni avis d'orientation, ni passage de nuit, ni séance, ni réglages de nuit, ni chiffres de ces fonctions, ni rien qui les évoque ; les demandes du premier lot fonctionnent comme avant (Q5).
- **AO5** — **Indisponibilité**, comme AS38 (Q6) : Ollama injoignable avant l'envoi, le travail reste dans la file sans consommer de tentative (un tour affiche « Assistant momentanément indisponible : votre demande partira dès son retour. ») ; coupure après l'envoi, échec « assistant indisponible » ; réponse vide ou inexploitable, échec « l'assistant n'a pas pu répondre ». Si l'adresse d'Ollama est retirée de l'installation pendant qu'un tour attend, ce tour échoue, « assistant indisponible », et ne bloque plus les demandes de son auteur (décision du 25.12.2026, ticket 20).
- **AO6** — **Limites des demandes** (Q3) : le plafond « Taille maximale des données lues » (AS20, AS21, AS32) et le « Délai maximal, réponse rapide » (AS5, AS32) s'appliquent à l'avis, à chaque tour et à la conclusion, avec les mêmes raisons d'échec (« données trop volumineuses », « délai dépassé »). Un thème volumineux fait seulement attendre plus longtemps. Le délai applicable est celui en vigueur au début du traitement. Si l'assistant décide lui-même de conclure, le tour et sa conclusion se partagent un seul délai ; une conclusion demandée par le BA a le délai entier. L'historique de la séance, les notes de séance et les listes d'écartées ne comptent pas dans la taille des données lues (décision du 25.12.2026, ticket 19).

### Avis d'orientation : production (tickets 02, 04, 06)

- **AO7** — **Passage de nuit** : chaque jour, à l'heure du réglage (AO53), ACTA met en file un avis pour chaque initiative non archivée qui a **changé depuis son dernier avis réussi** ; une initiative qui n'en a jamais eu compte comme changée. Au plus un avis par nuit et par initiative. Aucun avis pour une initiative archivée, aucune règle de calendrier. L'heure est celle du serveur, réglée sur l'heure suisse (`APP_TIMEZONE`, `Europe/Zurich` par défaut) ; la date du jour des retards et des actions suggérées suit ce même fuseau. Un passage manqué parce qu'ACTA était arrêté est rattrapé au redémarrage, le même jour, derrière les demandes des BA (décisions du 19.12.2026, ticket 14).
- **AO8** — **Changement** : création, modification ou suppression d'un élément lu pour l'avis (fiche, parties prenantes, besoins, exigences, tickets, liste des pages) ; retenir une proposition en est un (l'élément est créé). N'en sont pas : écarter une proposition ou revenir sur ce choix, ouvrir un écran, le passage du temps (ticket 02, point 2).
- **AO9** — **Priorité** : les demandes des BA, tours et conclusions compris, passent toujours avant les avis en attente ; un avis en cours se termine ; les avis non produits au matin se font dans la journée, entre les demandes. Le parallélisme est celui de l'administration (AS32).
- **AO10** — **Tentatives** (réglage AO53, 1 par défaut) : au-delà de 1, la relance a lieu après le délai entre deux tentatives (30 min par défaut) et attend son tour derrière les demandes des BA. Toutes échouées : le précédent avis reste affiché ; l'initiative est reprise la nuit suivante. Tentatives à 0 : aucun avis n'est lancé ; les avis existants restent affichés et leurs propositions retenables (ticket 02, points 6 à 8). Décisions du 23.12.2026 (ticket 15) : « données trop volumineuses » et un arrêt d'ACTA pendant l'avis comptent comme une tentative échouée et donnent lieu à une relance s'il en reste ; chaque tentative relit l'initiative (date de lecture de la tentative réussie) et prend le délai maximal et le plafond en vigueur à son début ; une relance encore prévue au passage suivant n'est pas doublée et garde les valeurs de son passage.
- **AO11** — **Lecture sans auteur** : ACTA lit l'initiative **comme un lecteur** de cette initiative, et jamais rien de personnel (demandes à l'assistant, séances, notes, signaux propres à une personne). Pour l'avis, « l'assistant ne voit jamais plus que l'utilisateur » devient « jamais plus que ce que voit chaque membre » (ticket 04, point 2). Les données sont lues au début du traitement ; c'est la **date de lecture** de l'avis.
- **AO12** — **Données lues** : la partie commune d'AS14 (fiche, parties prenantes, besoins, exigences, tickets, actions suggérées affichées, liste des pages), le référentiel BABOK (tâches couvertes ou non, horizons si le module agile est activé), les huit thèmes du Parcours avec leurs tâches et leurs nombres (TH1, TH11), et les **faits calculés** d'AS16 en tête, **retards d'échéance compris** (ticket 06, constat 7). Jamais transmis : ce qu'exclut AS15, et rien de personnel (AO11).
- **AO13** — **Ce qui est envoyé au modèle** : le Guide de l'assistant pour l'avis (AO49), en instructions système ; puis les données lues ; puis la **liste des propositions écartées** de l'initiative (AO31) avec la consigne de ne pas les reproposer ; puis la consigne de répondre dans la forme attendue (AO15) et dans la langue d'AO14.
- **AO14** — **Langue** (Q9) : le texte rédigé par l'assistant est dans la langue d'ACTA du **premier propriétaire actif** de l'initiative (le plus ancien par date d'entrée) au moment de la lecture ; en français s'il n'y en a aucun. Les libellés fixes (titres, sortes, champs, statuts, tâches BABOK) s'affichent dans la langue de chaque lecteur.
- **AO15** — **Forme de la réponse** : ACTA demande au modèle une réponse **structurée** (les trois parties d'AO17, chaque proposition avec sa sorte et ses champs), pour afficher les cartes et préremplir les formulaires. Une réponse qui n'a pas cette forme est un échec « l'assistant n'a pas pu répondre ». Voir le point de vigilance 1.
- **AO16** — **Conservation** : une initiative garde **un seul avis**, le dernier réussi ; le nouveau remplace le précédent seulement s'il réussit. Personne ne l'efface, administrateur compris ; il disparaît avec l'initiative supprimée. Initiative archivée : le dernier avis reste lisible, rien ne s'y retient (tickets 02, point 12 ; 04, point 3).

### Avis d'orientation : contenu et affichage (tickets 02, 04, 07)

- **AO17** — **Trois parties** :
  - « Où en est l'initiative » : 3 à 5 lignes, sans jamais déclarer un thème « fait » ;
  - « Le thème sur lequel travailler » : **un seul** thème (1 à 8), avec sa raison ;
  - pour ce thème seulement, « Ce qui est à faire » (ses tâches BABOK, jugées par l'assistant, avec le renvoi éventuel à une action suggérée) et « Ce que l'assistant propose » (propositions, AO21).

  Un thème désigné hors de 1 à 8 rend la réponse inexploitable (AO15).
- **AO18** — **Place** : dans l'onglet « Actions suggérées » du Parcours, qui garde son nom. En tête, « Avis d'orientation de l'assistant », la date de lecture (« Lu cette nuit à 02 h 14 » si l'initiative a été lue le jour même entre 00:00 et 06:00, décision du 19.12.2026 ; sinon la date et l'heure) et, si besoin, la mention d'AO19 ; puis, côte à côte, « Où en est l'initiative » et « Le thème sur lequel travailler » (numéro, nom, raison, « Ouvrir ce thème » et « Être questionné sur ce thème ») ; puis le tableau : à gauche « Ce qui est à faire », suivi de la liste « Actions suggérées (règles fixes) » R1 à R15 ; à droite « Ce que l'assistant propose ». En pied, la phrase de nature (ticket 07, point 2).
- **AO19** — **Initiative changée** : après la date de lecture, un changement au sens d'AO8 ajoute « L'initiative a changé depuis cet avis. » et, si les tentatives sont au-dessus de 0, « Un nouvel avis sera préparé la nuit prochaine. » (ticket 04, point 6).
- **AO20** — **Sans avis** : tant qu'aucun avis n'a réussi, l'onglet montre les actions suggérées comme aujourd'hui, sans bloc d'avis. **Le dernier avis des demandes (TH17) est retiré** de l'onglet ; les demandes restent dans l'onglet « Assistant » et dans le fil (ticket 07, point 3). Le bouton « Demander à l'assistant » reste dans l'en-tête. Écran du thème désigné : un rappel discret « Désigné par l'assistant », suivi de la raison (ticket 07, point 4).

### Propositions de l'assistant (tickets 01, 05, 07)

- **AO21** — **Création seulement**, six sortes : partie prenante, besoin, exigence, Question, Risque, Action. Champs selon la sorte (ticket 01, point 4) ; jamais de statut, de responsable, d'échéance, d'Epic ni de lien hors de ceux du point 4. Chaque proposition porte une courte **justification** (« Pourquoi : »), affichée sur sa carte, jamais recopiée dans l'élément. Aucun nombre maximal de propositions (ticket 06, (d)).
- **AO22** — **Où** : dans l'avis d'orientation et dans la conclusion d'une séance seulement ; jamais dans un tour, jamais dans les demandes du premier lot.
- **AO23** — **Doublon d'une action suggérée** (Q2) : ACTA **ne montre pas** une proposition d'Action dont la tâche BABOK et la technique sont celles d'une action suggérée affichée (R1 à R15) au moment de la lecture. Une proposition sans technique est retirée si une action suggérée a la même tâche, sans technique non plus.
- **AO24** — **Valeurs inexploitables** : un élément cité qui n'existe pas ou que le lecteur ne voit pas, une tâche, une technique ou une valeur hors des listes d'ACTA laissent le champ vide ; une proposition sans sorte connue ou sans titre n'est pas montrée.
- **AO25** — **Propositions liées** : une proposition cite un élément existant ou une autre proposition du même avis (ou de la même conclusion), jamais celle d'un autre. Tant que la proposition citée n'est pas retenue, la carte porte « Cite une autre proposition de cet avis : retenez-la d'abord pour que le lien soit prérempli. » ; une fois retenue, le formulaire est prérempli avec l'élément créé.
- **AO26** — **Retenir** ouvre le formulaire de création habituel, prérempli et modifiable, avec « Formulaire de création habituel, prérempli par l'assistant. Rien n'est créé tant que vous n'enregistrez pas. » et la mention « proposé par l'assistant ». C'est l'enregistrement qui crée l'élément ; « Annuler » ne crée rien et ramène à l'avis ou au panneau de la séance. Enregistrée, la carte porte « Retenue » et la référence de l'élément (ou « élément supprimé » s'il a disparu) ; elle ne se retient pas une seconde fois.
- **AO27** — **Trace d'origine** : l'élément créé garde définitivement, pour tous les membres, la mention fixe « proposé par l'assistant », non modifiable, sans lien vers l'avis ; qui l'a retenu et quand se lit dans son historique de création. Il garde aussi la version du guide qui l'a proposé (AO51), sans l'afficher.
- **AO28** — **Écarter** : la carte, grisée, porte « Écartée par {nom}, {date} » (« par vous, aujourd'hui » pour soi) et « Revenir sur ce choix ». Dans l'avis, la marque est visible de tous ceux qui le voient ; dans une séance, de son auteur seul. Pour soi, un autre jour : « Écartée par vous, le {date} ». Retenir et écarter s'excluent : une proposition retenue ne s'écarte pas ; une proposition écartée ne se retient qu'après être revenu sur ce choix (si elle est écartée pendant que le formulaire est ouvert, l'enregistrement est refusé : « Cette proposition a été écartée : revenez sur ce choix pour la retenir. »). Tout propriétaire ou contributeur peut revenir sur le choix d'un autre. Anglais : « Dismiss », « Dismissed by you, today », « Dismissed by you on {date} », « Undo » (décisions du 24.12.2026, ticket 17).
- **AO29** — **Qui retient ou écarte** : le même droit que pour créer l'élément à la main (propriétaire ou contributeur), sur une initiative non archivée. Un lecteur, partie prenante invitée ou non, voit les cartes sans « Retenir » ni « Écarter ». Une proposition reste retenable tant que son avis ou sa séance est visible, même si l'initiative a changé ; ACTA ne cherche pas les doublons.

### Propositions écartées (tickets 02, 05, Q8)

- **AO30** — Les marques « Écartée » d'un avis disparaissent de l'écran avec l'avis remplacé ; les éléments retenus gardent leur mention.
- **AO31** — **Liste des écartées de l'initiative**, tenue par ACTA (sorte et titre), depuis le début, sans limite : toute proposition écartée dans un avis d'orientation y entre ; « Revenir sur ce choix » l'en retire. Elle est transmise à chaque nouvel avis et à chaque conclusion de séance, avec la consigne de ne pas les reproposer.
- **AO32** — **Écartées d'un BA** : une proposition écartée dans la conclusion d'une séance est gardée pour ce BA et cette initiative, transmise à ses conclusions suivantes ; jamais à l'avis d'orientation ni à un autre BA. Elle disparaît si le BA revient sur ce choix ou efface la séance (Q8). « Revenir sur ce choix » la retire (même sorte, même titre) de toute la liste de ce BA sur l'initiative, quelle que soit la séance (décision du 25.12.2026, ticket 19).

### Séance de questionnement (tickets 05, 07, 10)

- **AO33** — **Séance** : un ensemble de tours sur **un seul thème** (1 à 8, pas « Hors des thèmes »), terminé par une conclusion. **Privée à son auteur**, administrateur compris ; seuls les éléments retenus deviennent visibles de tous.
- **AO34** — **Lancement** : « Être questionné sur ce thème », dans l'en-tête de l'écran de chaque thème et dans l'avis ; « Reprendre la séance » si l'auteur a une séance ouverte sur ce thème. Au plus **une séance ouverte par personne et par initiative** : avec une séance ouverte sur un autre thème, le bouton de ce thème ouvre le panneau de la séance ouverte. Propriétaire ou contributeur d'une initiative non archivée ; absent pour un lecteur. Avec une demande non terminée ailleurs, le lancement est refusé avec le message d'AS3 et aucune séance n'est créée (décision du 21.12.2026).
- **AO35** — **Panneau latéral** par-dessus l'écran du thème, fermable par « Fermer » sans perdre la séance (on reste sur l'écran du thème) : « Séance privée : vous seul la voyez. », les tours passés (questions, réponses, « Sans réponse »), le tour en cours (« Tour {n} sur 5 au plus », une zone « Votre réponse (facultative) » par question, « Envoyer mes réponses », « Conclure maintenant », « Abandonner la séance »), l'attente (« En attente dans la file de l'assistant… (vous pouvez quitter l'écran) »). Ouvert depuis l'avis, le panneau s'ouvre sur l'écran du thème désigné.
- **AO36** — **Tour** : de 1 à 3 questions de l'assistant ; le BA répond à chacune en texte libre ou la laisse sans réponse. **Au plus 5 tours**, puis la conclusion ; le BA la demande à tout moment (« Conclure maintenant », ses réponses en cours sont envoyées avec) ; l'assistant peut conclure plus tôt. Aucune proposition dans un tour. Une réponse compte 2 000 caractères au plus (décision du 21.12.2026). L'assistant peut conclure dès le premier tour, avant toute réponse (décision du 25.12.2026, ticket 19). « À tout moment » vaut aussi après un tour qui n'a pas abouti (AO42).
- **AO37** — **Données d'une séance** (ticket 06, (c)) : relues à jour à chaque tour, avec les droits de l'auteur (ADR-0006) : la fiche, les éléments **du thème** en détail (TH4 à TH6), le reste de l'initiative en **résumé chiffré** (nombres par sorte et par thème), les tâches BABOK du thème, les faits calculés d'AS16, retards compris. Rien de personnel d'un autre membre. Les pages du thème sont transmises par leur référence et leur titre, sans leur contenu (décision du 21.12.2026).
- **AO38** — **Ce qui est envoyé à chaque tour** : la partie commune du Guide de l'assistant pour le questionnement et la partie de ce thème (AO49) en instructions système ; puis les données ; puis les **notes de séance** de ce BA sur cette initiative (AO47) ; puis l'**historique** de la séance (questions et réponses) ; puis les dernières réponses. Pour la conclusion s'y ajoutent les propositions de l'avis d'orientation en cours (retenues, écartées, en attente), la liste d'AO31 et celle d'AO32, avec la consigne de ne rien reproposer. Rien d'une séance ne passe dans l'avis d'orientation.
- **AO39** — **Langue** : celle d'ACTA de l'auteur au moment de chaque tour (AS18, Q10).
- **AO40** — **File** : un tour ou une conclusion non terminé compte comme **la demande non terminée de son auteur** (AS3) : avec une demande non terminée ailleurs, « Envoyer mes réponses » et « Conclure maintenant » sont refusés avec le message d'AS3. Il passe dans la file comme une demande, avant les avis d'orientation ; prêt, il produit un **avis non lu** (AS23), qui ouvre le panneau de la séance.
- **AO41** — **Interrompre, reprendre, abandonner** : séance ouverte sans limite de durée ; « Abandonner la séance » la termine sans conclusion et annule un tour en file (AS6) ; une séance abandonnée reste lisible et effaçable. L'abandon coupe aussitôt l'appel en cours à Ollama (confirmé le 25.12.2026, ticket 20). Si des réponses sont saisies sans être envoyées, la confirmation ajoute : « Vos réponses non envoyées seront perdues. » (décision du 25.12.2026, ticket 23).
- **AO42** — **Échec d'un tour ou de la conclusion** (Q7) : la séance reste ouverte ; le panneau affiche la raison et « Renvoyer », qui renvoie les mêmes réponses (ou redemande la conclusion) dans la file. Le tour échoué ne compte pas dans les 5 tours. Aucune relance automatique (AS7). Un tour annulé parce que les droits étaient perdus (AO43) se renvoie de même, une fois les droits retrouvés : « Ce tour a été annulé : l'initiative était archivée ou vous n'y étiez plus contributeur. » (confirmé le 25.12.2026, ticket 20). Pour un tour non abouti (échoué ou annulé), « Conclure maintenant » est proposé à côté de « Renvoyer » : la conclusion prend la place de ce tour et porte sur les réponses déjà données, même s'il n'y en a encore aucune, le premier tour ayant échoué (décision du 25.12.2026, ticket 23).
- **AO43** — **Droits en cours de séance** (Q8) : droits revérifiés au début du traitement et avant d'enregistrer, comme AS8. Si l'initiative est archivée ou si l'auteur devient lecteur, la séance reste **lisible** par lui, qui peut l'abandonner ou l'effacer ; plus de tour ni de conclusion ; un tour en file est annulé. Elle redevient utilisable si l'initiative est désarchivée ou s'il redevient contributeur. S'il quitte l'initiative, sa séance est masquée et réapparaît s'il redevient membre (AS9). En lecture seule, la séance ouverte s'ouvre depuis la liste « Mes séances sur ce thème » de l'écran de son thème (« Séance ouverte, en lecture seule »), le bouton restant absent (AO34 ; décision du 25.12.2026, ticket 20).
- **AO44** — **Conclusion** : « Synthèse » courte, « Ce que l'assistant propose » (cartes d'AO21 à AO29), « Notes de séance » avec « Rédigées par l'assistant, gardées pour vos prochaines séances sur cette initiative. Vous seul les voyez. » et « Effacer », puis « Effacer la séance ». Une séance conclue ne reçoit plus de tour. Pour la retrouver : l'écran du thème porte une liste discrète, repliée, « Mes séances sur ce thème ({n}) », avec la date et l'heure de chacune (« Séance conclue le {date} », « Séance abandonnée le {date} »), visible de leur auteur seul ; un clic rouvre le panneau sur elle ; « Être questionné sur ce thème » lance une nouvelle séance (décisions du 25.12.2026, tickets 19 et 20).
- **AO45** — **Conservation et effacement**, comme une demande (AS9) : sans limite pour son auteur, masquée s'il n'est plus membre, supprimée avec l'initiative, effaçable par lui définitivement (une séance avec un tour en file est d'abord annulée). Les éléments retenus restent. « Effacer la séance » est proposé à tout moment, aussi sur une séance ouverte, sans l'abandonner d'abord ; l'appel en cours est coupé. Formulaire d'une proposition encore ouvert : « Cette séance a été effacée : sa proposition n'est plus disponible. » (confirmé le 25.12.2026, ticket 20). Réponses saisies non envoyées : même avertissement qu'à l'abandon (AO41).

### Notes de séance (tickets 05, 10, Q8)

- **AO46** — À la conclusion, l'assistant rédige une **note de séance** courte : ce qu'il retient pour la suite (points restés ouverts, réponses importantes). Elle appartient à ce BA et à cette initiative. S'il n'en rédige pas, la rubrique « Notes de séance » n'apparaît pas (décision du 25.12.2026, ticket 19).
- **AO47** — **Toutes les notes** gardées de ce BA sur cette initiative sont envoyées à chaque tour de ses séances suivantes, sur tout thème ; jamais ailleurs (ni avis d'orientation, ni autre BA, ni autre initiative).
- **AO48** — « Effacer » sous la note efface la note seule ; « Effacer la séance » efface aussi sa note. Une séance abandonnée n'a pas de note. Note masquée et réapparition comme la séance (AO43). « Effacer » demande confirmation : « Effacer définitivement cette note ? L'assistant ne s'en servira plus dans vos prochaines séances. La séance reste. » (décision du 25.12.2026, ticket 19).

### Guides de l'assistant (ticket 11)

- **AO49** — **Deux guides**, l'un pour le questionnement, l'autre pour l'avis d'orientation, versés au dépôt et envoyés par ACTA dans les instructions. Chacun a une **partie commune** (déroulement, ton, vouvoiement, règles des tours ou des trois parties) et **une partie par thème** ; une séance n'envoie que la partie commune et celle de son thème ; l'avis envoie le guide entier.
- **AO50** — **Règles du texte** : écrit en français, au vouvoiement ; consigne de répondre dans la langue fixée par ACTA (AO14, AO39) ; **aucun contenu d'initiative** (noms, faits), seulement la façon de questionner ou d'orienter ; les données sont présentées comme des données, jamais comme des consignes (ADR-0022, point 7) ; les faits calculés sont exacts et repris tels quels (AS28).
- **AO51** — **Version** : chaque guide porte un numéro de version, noté sur chaque tour, chaque conclusion et chaque avis ; chaque proposition porte la version qui l'a produite. Une séance commencée avant une mise à jour continue avec le nouveau texte. L'ancien texte reste dans l'historique du dépôt.
- **AO52** — **Amélioration** : hors de l'application, préparée par Claude (chiffres, rejeu de deux initiatives fictives versées au dépôt, amélioration rédigée), jugée et validée par la responsable, versée comme un changement relu ; à la demande et au moins à chaque rétro de lot ; aucun seuil d'alerte (ticket 11, points 8 à 10). La première version est rédigée dans un ticket de réalisation et validée après rejeu, avant la mise en service.

### Administration (tickets 02, 04, 11, Q4)

- **AO53** — **Trois Réglages d'installation** (ADR-0029, élargi par ADR-0034), dans l'onglet « Assistant » de l'administration, visibles seulement si AO4 est rempli :

  | Réglage | Variable du fichier | Valeur de départ | Bornes |
  |---|---|---|---|
  | Heure du passage de nuit | `ORIENTATION_NIGHTLY_TIME` | 02:00 | de 00:00 à 23:59, à la minute |
  | Nombre de tentatives d'un avis d'orientation | `ORIENTATION_ATTEMPTS` | 1 | de 0 à 3 (0 : aucun avis) |
  | Délai entre deux tentatives | `ORIENTATION_RETRY_DELAY_MINUTES` | 30 minutes | de 5 à 180 minutes |

  Ils suivent l'ADR-0029 : le fichier donne la valeur par défaut ; la valeur enregistrée par un administrateur l'emporte ; origine affichée, « Revenir à la valeur du fichier », historique sans limite. Une valeur hors bornes est refusée avec un message qui donne les bornes. Une variable absente, vide ou hors bornes dans le fichier vaut la valeur de départ. Une modification vaut à partir du passage suivant ; un passage commencé, un avis en cours et ses relances déjà prévues gardent l'ancienne valeur. Un seul passage par jour : une nouvelle heure vaut pour le lendemain si celui du jour a eu lieu ; sinon, une heure déjà passée le lance aussitôt (confirmé le 25.12.2026, ticket 21).
- **AO54** — **Chiffres de l'avis d'orientation**, en plus de ceux d'AS33, pour les 30 derniers jours et depuis le début : avis produits, avis échoués, durée moyenne d'un avis ; début et fin du dernier passage de nuit et nombre d'initiatives traitées (ticket 04, point 5). Décision du 25.12.2026 (ticket 21) : le passage est « en cours » jusqu'à la fin de son dernier avis, « traitées X sur Y » compte les avis réussis ou définitivement échoués sur les avis mis en file ; un passage sans avis à produire se termine aussitôt ; un avis en retard reste compté dans son passage d'origine, et la ligne « Avis encore en attente » compte les avis pas encore terminés, de tous les passages ; la durée moyenne porte sur les avis produits, de la lecture de l'initiative à la fin ; les 30 jours se comptent depuis la mise en file.
- **AO55** — **Chiffres des guides**, par guide, version et thème, cumulés depuis la mise en service de chaque version : séances ouvertes, abandonnées, conclues ; nombre moyen de tours ; conclusions demandées par le BA ou décidées par l'assistant ; propositions retenues, écartées, en attente, par sorte (ticket 11, points 6 et 7). Décisions du 25.12.2026 (ticket 21) : une séance compte sous la version de son dernier tour abouti ou de sa conclusion, un tour échoué ou annulé ne compte pas, « version non connue » si aucun n'a abouti ; le nombre moyen de tours porte sur les séances conclues, sans les tours échoués ni la conclusion ; « en attente » ne compte que les propositions d'un avis ou d'une conclusion encore conservés, retenues et écartées restent cumulées ; « encore ouvertes » compte les séances ouvertes en ce moment ; une proposition retenue ou écartée avant cette version, dont l'avis a déjà été remplacé, n'entre pas dans les chiffres (thème non gardé).
- **AO56** — Comme AS34 : jamais par personne ni par initiative ; aucun accès de l'administrateur à un avis, une séance ou une note, sauf comme membre ordinaire ; calculés sur ce qui est conservé (une séance effacée n'y compte plus) ; une fonction de la base qui ne livre que des agrégats (ADR-0034).

### Permissions (ADR-0006, `CODING_STANDARDS.md`)

- **AO57** — Règles dans `shared/src/roles.ts` et RLS :
  - lire l'avis d'orientation de l'initiative : être membre (lecteur compris) ;
  - retenir ou écarter une proposition d'un avis, revenir sur ce choix : droit de création de l'élément, initiative non archivée ;
  - lancer, poursuivre, conclure une séance : propriétaire ou contributeur, compte actif, initiative non archivée ;
  - lire, abandonner, effacer une séance et ses notes : en être l'auteur et être membre ;
  - retenir ou écarter une proposition d'une séance : en être l'auteur, avec le droit de création de l'élément ;
  - écrire un avis d'orientation : le traitement de fond seulement ;
  - administrateur : réglages et chiffres seulement.
- **AO58** — Une section de `scripts/roles/` vérifie qu'un autre membre et l'administrateur ne voient ni ne comptent la séance ni les notes d'autrui ; qu'un lecteur voit l'avis sans retenir ; qu'**aucune demande, séance ni note** n'entre dans les données d'un avis d'orientation (ticket 04, point 2).

### Textes

- **AO59** — Composants maison (ADR-0017), tokens de design (ADR-0018), textes en français et en anglais (ADR-0013). Les textes sont ceux de la maquette (`TXT`), sauf les libellés propres à la variante A (« Orientation », « Avis d'orientation » seul, « Voir l'avis »), non repris. Textes nouveaux, proposés ici :

  | Clé | Français | Anglais |
  |---|---|---|
  | Date de lecture | Lu cette nuit à {heure} / Lu le {date} à {heure} | Read last night at {time} / Read on {date} at {time} |
  | Marque d'une proposition écartée par un autre | Écartée par {nom}, le {date} | Dismissed by {name} on {date} |
  | Élément retenu disparu | élément supprimé | item deleted |
  | Renvoyer après un échec | Renvoyer | Send again |
  | Échec d'un tour | Ce tour n'a pas abouti : {raison}. | This round did not complete: {reason}. |
  | Séance devenue en lecture seule | Séance en lecture seule : l'initiative est archivée ou vous n'y êtes plus contributeur. | Read-only session: the initiative is archived or you are no longer a contributor. |
  | Séance abandonnée | Séance abandonnée, sans conclusion. | Session abandoned, without a conclusion. |
  | Confirmation d'effacement de la séance | Effacer définitivement cette séance, ses tours, sa conclusion et sa note ? Les éléments retenus restent. | Permanently erase this session, its rounds, conclusion and note? Kept items remain. |
  | Confirmation d'abandon | Abandonner la séance ? Elle restera lisible, sans conclusion. | Abandon the session? It will remain readable, without a conclusion. |
  | Ajout aux deux confirmations, réponses saisies non envoyées | Vos réponses non envoyées seront perdues. | Your unsent answers will be lost. |
  | Réglages (titres) | Heure du passage de nuit · Nombre de tentatives d'un avis d'orientation · Délai entre deux tentatives | Nightly run time · Attempts to prepare guidance advice · Delay between attempts |
  | Chiffres (titres) | Avis d'orientation · Séances de questionnement | Guidance advice · Questioning sessions |

## Cas limites (`docs/agents/cas-limites-du-cadrage.md`)

| Cas limite | Où c'est tranché |
|---|---|
| Valeur absente | Pas d'adresse d'Ollama : premier lot seul (AO4). Initiative sans avis : actions suggérées seules (AO20). Aucun propriétaire actif : avis en français (AO14). Champ de proposition inexploitable : vide (AO24). BA sans note : séance sans note (AO47). |
| Valeur par défaut vide | Variable de nuit absente, vide ou hors bornes dans le fichier : valeur de départ (AO53). |
| Effacement | Avis non effaçable, remplacé ou supprimé avec l'initiative (AO16). Séance et note effacées (AO45, AO48). Élément retenu supprimé : « élément supprimé » (AO26). Élément cité supprimé : champ vide (AO24). Proposition écartée : retirée des listes par « Revenir sur ce choix » (AO31, AO32). |
| Retour en arrière | « Revenir sur ce choix » (AO28) ; retour à la valeur du fichier (AO53) ; séance redevenue utilisable (AO43) ; tentatives remises au-dessus de 0 : les initiatives changées reprennent la nuit suivante (AO7, AO10). |
| Remplacement d'une valeur en service | Heure, tentatives, délai : effet au passage suivant, rien de commencé n'est touché (AO53). Nouvelle version d'un guide : séance en cours continue avec le nouveau texte (AO51). |
| Rôles | Avis : tout membre voit, propriétaire ou contributeur retient (AO29, AO57). Séance : propriétaire ou contributeur, privée (AO33, AO34). Archivée : avis lisible sans retenir, séance en lecture (AO16, AO43). Administrateur : réglages et chiffres (AO56). Membre parti : avis et séance masqués (ticket 04, point 1 ; AO43). |
| Travail en cours | Avis en cours terminé, demandes prioritaires (AO9). Tour en file annulé si les droits tombent (AO43). Délai et plafond pris au début du traitement (AO6). |
| Procédures existantes | `INSTALL.md`, « Assistant » : brancher l'API au réseau d'Ollama et donner `OLLAMA_URL` à l'API ; `.env.example` : les trois variables de nuit et le rôle nouveau d'`OLLAMA_URL` (ADR-0035). Commentaire de `compose.yaml` « Hermes ↔ Ollama, sans Internet » à corriger. `CONTEXT.md` : voir « Mises à jour ». |
| Information affichée | L'avis est dans « Actions suggérées », ouvert depuis le Parcours (AO18) ; le thème désigné porte un rappel (AO20) ; un tour prêt produit un avis non lu (AO40). |
| Sortie d'un écran | « Fermer » le panneau : écran du thème, séance gardée (AO35). « Abandonner » : séance abandonnée, panneau ouvert sur elle (AO41). « Annuler » d'un formulaire prérempli : retour à l'avis ou au panneau, rien de créé (AO26). « Ouvrir ce thème » : écran du thème. |
| Versions client et serveur | Le mobile n'est pas concerné ; l'API ajoute des champs (mention « proposé par l'assistant ») sans rien retirer, un APK ancien les ignore. Aucun nouvel APK. |

## Questions tranchées le 18.12.2026 (ticket 08)

1. **Q1** — Chemin de l'avis d'orientation : appel direct d'Ollama, comme la séance (AO1).
2. **Q2** — Action suggérée reprise comme proposition : ACTA la retire (même tâche, même technique) (AO23).
3. **Q3** — Limites : plafond et délai Rapide des demandes ; un thème volumineux fait seulement attendre (AO6).
4. **Q4** — Bornes des réglages de nuit : 00:00 à 23:59 ; 0 à 3 tentatives ; 5 à 180 minutes (AO53).
5. **Q5** — Sans adresse d'Ollama : premier lot seul (AO4).
6. **Q6** — Ollama injoignable : comme AS38, aucune tentative consommée avant l'envoi (AO5).
7. **Q7** — Échec d'un tour : séance ouverte, « Renvoyer », tour non compté (AO42).
8. **Q8** — Séance sur une initiative archivée ou auteur devenu lecteur : lecture, abandon, effacement (AO43). Proposition écartée dans une séance : gardée pour les conclusions suivantes de ce BA (AO32). Notes : toutes relues, effacées avec leur séance (AO47, AO48).
9. **Q9** — Langue de l'avis : celle du premier propriétaire actif, français à défaut (AO14).
10. **Q10** — Langue de la séance : celle de l'auteur à chaque tour (AO39).

**À confirmer à la relecture** (déduits par analogie, sans question posée) : AO24 (valeurs inexploitables), le message d'AS3 repris tel quel pour un tour refusé (AO40), la variable de fichier vide ou hors bornes (AO53), l'heure du serveur (AO7), les textes nouveaux d'AO59.

## Points de vigilance

À vérifier **au premier ticket**, avant toute construction ; un résultat contraire est rapporté à la responsable, sans contournement inventé :

1. **Réponse structurée.** Les mesures du ticket 06 ont obtenu du Markdown. Vérifier qu'Ollama, avec `batiai/gemma4-26b:iq4` sans réflexion, rend de façon fiable une réponse structurée (schéma JSON) pour l'avis et la conclusion, et mesurer la durée par rapport aux 2 min 45 s du ticket 06.
2. **Réseau.** L'API rejoint le réseau `assistant-modele` (ADR-0035) ; vérifier qu'elle joint Ollama sans gagner d'accès à Internet, sur le PC et en production.
3. **Contexte du modèle.** Vérifier que les appels directs avec 65 536 tokens ne font plus recharger le modèle entre une demande par Hermes et un tour (ticket 06, constat 8). *Résultat contraire au ticket 12 (Hermes travaille à 131 072 tokens, la taille inscrite dans le modèle) : remplacé par AO3 et l'ADR-0036.*
4. **Cache entre les tours.** Les données relues à chaque tour changent le début du message si l'initiative a changé : placer instructions et guide en tête, stables, pour garder le cache d'Ollama (tours suivants de 15 à 25 s au ticket 10).

Autres points :
- La qualité reste la vraie limite du modèle (ticket 06, constats 5 à 7) : la phrase de nature et la justification ne sont pas facultatives ; la revue des guides (AO52) est le moyen d'amélioration.
- Le premier tour d'une grande initiative peut dépasser 3 minutes ; AO37 le réduit, sans le garantir.

## Mises à jour de la documentation

À faire dans les tickets de réalisation, après validation :
- **`CONTEXT.md`** : « Assistant » (l'avis d'orientation lit comme un lecteur, AO11) ; « Demande à l'assistant » (un tour ou une conclusion compte comme la demande non terminée, AO40) ; « Guide de l'assistant » (deux guides, version) ; « Passage de nuit » (réglages) ; « Avis de l'assistant » (la phrase « que le BA retient ou écarte » vaut pour les propositions).
- **`INSTALL.md`** et **`.env.example`** : voir « Procédures existantes ».
- **Spécification des thèmes** : TH17 est remplacé par AO20 pour le dernier avis.

## Tickets

Découpage validé par la responsable fonctionnelle le 18.12.2026, en tranches verticales. Ordre : 12 ; puis 13 et 14 ; puis 15, 16 et 18 ; puis 17, 19 et 20 ; enfin 21 et 22.

| Ticket | Bloqué par |
|---|---|
| [12 — Vérifications sur Ollama](issues/12-verifications-sur-ollama.md) | — |
| [13 — Première version des deux guides et des deux initiatives fictives](issues/13-premiere-version-des-guides.md) | 12 |
| [14 — L'avis d'orientation de bout en bout](issues/14-avis-d-orientation-de-bout-en-bout.md) | 12 |
| [15 — Tentatives, indisponibilité et échecs de l'avis](issues/15-tentatives-et-echecs-de-l-avis.md) | 14 |
| [16 — Retenir une proposition](issues/16-retenir-une-proposition.md) | 14 |
| [17 — Écarter une proposition](issues/17-ecarter-une-proposition.md) | 16 |
| [18 — Séance de questionnement : les tours](issues/18-seance-de-questionnement-les-tours.md) | 14 |
| [19 — Conclusion et notes de séance](issues/19-conclusion-et-notes-de-seance.md) | 17, 18 |
| [20 — Séance : abandon, échecs, droits et effacement](issues/20-seance-abandon-echecs-droits-effacement.md) | 19 |
| [21 — Administration : réglages de nuit et chiffres](issues/21-administration-reglages-et-chiffres.md) | 15, 20 |
| [22 — Glossaire, documentation et livraison](issues/22-glossaire-documentation-et-livraison.md) | 13, 21 |
