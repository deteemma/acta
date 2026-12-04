-- Modèle de l'assistant, Réglage d'installation (ADR-0029, reglages-installation
-- ticket 04) : nom du modèle d'Ollama (OLLAMA_MODEL), indiqué à Hermes à chaque
-- demande. Saisie libre (RI14) ; ni secret, ni lié à un fournisseur. Règles dans
-- @app/shared (installation-settings.ts).

ALTER TABLE installation_setting DROP CONSTRAINT installation_setting_setting_check;
ALTER TABLE installation_setting ADD CONSTRAINT installation_setting_setting_check
  CHECK (setting IN ('assistantUrl', 'assistantModel', 'googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret'));
ALTER TABLE installation_setting_change DROP CONSTRAINT installation_setting_change_setting_check;
ALTER TABLE installation_setting_change ADD CONSTRAINT installation_setting_change_setting_check
  CHECK (setting IN ('assistantUrl', 'assistantModel', 'googleClientId', 'googleClientSecret', 'microsoftClientId', 'microsoftClientSecret'));

-- Comme en 0053, avec le modèle : le traitement de fond le lit avant chaque envoi.
CREATE OR REPLACE FUNCTION installation_setting_value(p_setting text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.value FROM installation_setting s WHERE s.setting = p_setting AND p_setting IN ('assistantUrl', 'assistantModel')
$$;
