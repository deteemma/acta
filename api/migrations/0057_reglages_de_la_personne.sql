-- Réglages de la personne (thèmes ticket 10, TH20, TH32) : gardés pour
-- l'utilisateur, sur tous ses appareils, comme sa langue (0003). Les valeurs par
-- défaut valent aussi pour les comptes existants : bulles d'aide activées,
-- « Ce qui est attendu de vous » déplié. Ajout sans rien retirer : un APK
-- existant ne les lit pas (TH39).
-- Les politiques RLS existantes de app_user s'appliquent : chacun ne modifie
-- que sa propre ligne.
ALTER TABLE app_user
  ADD COLUMN help_tips_enabled boolean NOT NULL DEFAULT true,
  ADD COLUMN expected_of_you_collapsed boolean NOT NULL DEFAULT false;
