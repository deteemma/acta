-- Identifiants Google et Microsoft, Réglages d'installation (ADR-0029,
-- reglages-installation ticket 03). Quatre réglages de plus : identifiant et
-- secret de chaque Fournisseur de connexion. Les secrets sont gardés en clair
-- dans installation_setting (RI21), mais n'entrent jamais dans l'historique :
-- leurs lignes y portent des valeurs vides, et l'Administration affiche
-- « valeur modifiée » (RI12). Règles dans @app/shared (installation-settings.ts).

ALTER TABLE installation_setting DROP CONSTRAINT installation_setting_setting_check;
ALTER TABLE installation_setting ADD CONSTRAINT installation_setting_setting_check
  CHECK (setting IN ('assistantUrl', 'googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret'));
ALTER TABLE installation_setting_change DROP CONSTRAINT installation_setting_change_setting_check;
ALTER TABLE installation_setting_change ADD CONSTRAINT installation_setting_change_setting_check
  CHECK (setting IN ('assistantUrl', 'googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret'));

-- Un secret ne figure jamais dans l'historique (RI12).
CREATE FUNCTION installation_setting_is_secret(p_setting text) RETURNS boolean
LANGUAGE sql IMMUTABLE AS $$
  SELECT p_setting IN ('googleClientSecret', 'microsoftClientSecret')
$$;

ALTER TABLE installation_setting_change ADD CONSTRAINT installation_setting_change_no_secret
  CHECK (NOT installation_setting_is_secret(setting) OR (old_value = '' AND new_value = ''));

-- Comme en 0053, mais sans valeur de secret dans l'historique.
CREATE OR REPLACE FUNCTION admin_set_installation_setting(p_setting text, p_value text, p_file_value text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  previous text;
  secret boolean := installation_setting_is_secret(p_setting);
BEGIN
  PERFORM require_admin();
  PERFORM pg_advisory_xact_lock(727004);
  SELECT value INTO previous FROM installation_setting WHERE setting = p_setting;
  previous := coalesce(previous, p_file_value, '');
  IF previous = p_value AND EXISTS (SELECT 1 FROM installation_setting WHERE setting = p_setting) THEN
    RETURN;  -- même valeur, déjà remplacée : rien ne change, rien à tracer
  END IF;
  INSERT INTO installation_setting (setting, value, updated_by, updated_by_name, updated_at)
  VALUES (p_setting, p_value, current_app_user_id(), admin_decider_name(), now())
  ON CONFLICT (setting) DO UPDATE
    SET value = EXCLUDED.value, updated_by = EXCLUDED.updated_by,
        updated_by_name = EXCLUDED.updated_by_name, updated_at = EXCLUDED.updated_at;
  INSERT INTO installation_setting_change (setting, old_value, new_value, reverted_to_file, changed_by, changed_by_name)
  VALUES (p_setting, CASE WHEN secret THEN '' ELSE previous END, CASE WHEN secret THEN '' ELSE p_value END,
          false, current_app_user_id(), admin_decider_name());
END
$$;

CREATE OR REPLACE FUNCTION admin_revert_installation_setting(p_setting text, p_file_value text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  previous text;
  secret boolean := installation_setting_is_secret(p_setting);
BEGIN
  PERFORM require_admin();
  PERFORM pg_advisory_xact_lock(727004);
  DELETE FROM installation_setting WHERE setting = p_setting RETURNING value INTO previous;
  IF previous IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO installation_setting_change (setting, old_value, new_value, reverted_to_file, changed_by, changed_by_name)
  VALUES (p_setting, CASE WHEN secret THEN '' ELSE previous END, CASE WHEN secret THEN '' ELSE coalesce(p_file_value, '') END,
          true, current_app_user_id(), admin_decider_name());
END
$$;

-- Identifiants et secrets remplacés, pour leur réapplication à Keycloak au
-- démarrage de l'API (RI19), hors de toute requête. Réservée à l'API
-- elle-même : refusée dans la transaction d'un Utilisateur, administrateur
-- compris, ou du traitement de fond de l'assistant. Sans ligne : la valeur du
-- fichier s'applique.
CREATE FUNCTION identity_provider_credentials() RETURNS TABLE (setting text, value text)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path = public AS $$
BEGIN
  IF current_app_user_id() IS NOT NULL OR current_user_is_admin()
     OR coalesce(current_setting('app.is_assistant_worker', true), '') = 'true' THEN
    RAISE EXCEPTION 'réservé au démarrage de l’API' USING ERRCODE = 'insufficient_privilege';
  END IF;
  RETURN QUERY
    SELECT s.setting, s.value FROM installation_setting s
    WHERE s.setting IN ('googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret');
END
$$;
