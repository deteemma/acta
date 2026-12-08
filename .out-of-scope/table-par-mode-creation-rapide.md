# Table par mode du formulaire de création rapide (mobile)

Sur le mobile, le formulaire de création rapide sert à deux choses : créer une action, et corriger une création encore en attente d'envoi (HL50). Il teste donc à quelques endroits s'il crée ou s'il corrige (`correcting ? … : …`) pour choisir le titre, les libellés et l'envoi. Une revue a proposé de remplacer ces tests par une petite table par mode.

Cette proposition n'est pas retenue (décision de la responsable fonctionnelle du 08.12.2026).

## Pourquoi elle est écartée

- Le formulaire n'a que deux modes, et le test revient environ cinq fois. Chaque test se lit sur place, à côté de ce qu'il commande.
- Une table déplacerait ces différences loin de l'endroit où elles servent, pour un gain faible.
- Rien ne change pour l'utilisateur. Le formulaire vient d'être validé, et le retoucher sans bénéfice visible coûterait une nouvelle validation dans ACTA dev.

Si un troisième mode apparaît (par exemple dupliquer une action), la question pourra se reposer.

Les revues de code ne rapportent plus cette remarque.

## Demandes précédentes

- [Ticket 10 « Dette de revue »](../.scratch/hors-ligne-mobile-modification/issues/10-dette-de-revue.md) du chantier `hors-ligne-mobile-modification`, remarque apparue à la revue du ticket 08.
