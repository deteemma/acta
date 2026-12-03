# 02: Réglages d'installation et adresse de l'assistant

**What to build:** Premier Réglage d'installation, de bout en bout : dans l'onglet « Assistant » de l'Administration, tout administrateur remplace l'adresse de l'assistant (`HERMES_URL`), voit d'où vient la valeur, peut revenir à la valeur du fichier, et consulte l'historique. Ce ticket pose le mécanisme commun repris par les tickets 03 et 04.

**Status:** done (validé par la responsable fonctionnelle le 03.12.2026)

Règles : [spécification](../spec.md) RI1, RI2, RI4 à RI11, RI13, RI20 ; ADR-0029.

- [x] Réglage enregistré en base ; valeur effective = valeur de l'administrateur si elle existe, sinon `.env` (RI4).
- [x] Prise en compte immédiate par l'API, sans redémarrage ; une demande en cours garde l'ancienne valeur (RI5).
- [x] L'assistant n'apparaît que si une adresse effective et `HERMES_API_KEY` existent, comme aujourd'hui.
- [x] Onglet « Assistant » : champ, origine de la valeur « valeur du fichier » ou « remplacée le … par … », bouton « Revenir à la valeur du fichier » (RI6, RI7, RI9).
- [x] Contrôle de forme `http://` ou `https://`, champ non vide, sans essai de connexion (RI13).
- [x] Historique : réglage, ancienne et nouvelle valeur, administrateur, date ; le plus récent d'abord ; ni modification ni effacement possibles, même en base par le compte applicatif (RI10, RI11).
- [x] Réservé aux administrateurs : politiques RLS, guards, section de `scripts/roles/` (RI8, RI20).
- [x] Tous les libellés en français et en anglais (ADR-0013).
- [x] Image Docker reconstruite pour la validation sur acta.localhost.

## Commentaires

### 02.12.2026 — Décisions de la responsable fonctionnelle pendant la réalisation

- **Fichier avec la clé `HERMES_API_KEY` mais sans adresse** : l'onglet « Assistant » apparaît avec le seul champ d'adresse, pour que l'administrateur puisse mettre l'assistant à disposition sans accès au serveur. Les paramètres, les chiffres et l'assistant des Utilisateurs n'apparaissent qu'une fois l'adresse saisie. Sans clé, rien ne change : pas d'onglet.
- **« Revenir à la valeur du fichier » quand le fichier n'a pas d'adresse** : refusé, avec le message « Le fichier de configuration ne donne pas d'adresse : en y revenant, l'assistant disparaîtrait. »

### 02.12.2026 — Réalisation

- Une demande En cours garde l'adresse notée au moment de son envoi, et c'est à cette adresse qu'elle se termine (RI5). Les demandes suivantes partent à la nouvelle adresse.
- `scripts/roles/38-reglages-d-installation.mjs` : les lignes d'historique créées par le test API sont retirées en fin de section par le compte propriétaire de la base, pour ne pas apparaître dans l'historique de validation.

### 03.12.2026 — Validation et décisions de la responsable fonctionnelle

Ticket validé sur acta.localhost. Trois points soumis après la revue, tous acceptés :

1. **Nettoyage du test des droits** : le retrait, par le compte propriétaire de la base, des seules lignes d'historique créées par la section 38 est accepté. Il ne remet pas en cause RI11 pour l'application.
2. **Forme enregistrée de l'adresse** : les espaces autour et le « / » final sont retirés, pour une saisie comme pour la valeur du fichier.
3. **Mention « (retour à la valeur du fichier) »** dans l'historique : conservée.
