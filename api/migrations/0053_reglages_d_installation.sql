-- Réglages d'installation (ADR-0029, reglages-installation ticket 02). Le
-- fichier .env donne la valeur par défaut ; une ligne d'installation_setting
-- existe quand un administrateur l'a remplacée, et l'emporte (RI4). Chaque
-- modification et chaque retour à la valeur du fichier ajoutent une ligne à
-- l'historique, que personne ne modifie ni n'efface (RI10, RI11). Règles dans
-- @app/shared (installation-settings.ts), appliquées par l'API ; la base garde
-- les valeurs et en réserve l'accès à l'administrateur (RI8, RI20, ADR-0006).

CREATE TABLE installation_setting (
  setting         text PRIMARY KEY CHECK (setting IN ('assistantUrl')),
  value           text NOT NULL CHECK (value <> ''),
  updated_by      text NOT NULL,             -- identifiant de l'administrateur
  updated_by_name text NOT NULL,             -- son nom au moment de la modification
  updated_at      timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE installation_setting_change (
  id               bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  setting          text NOT NULL CHECK (setting IN ('assistantUrl')),
  old_value        text NOT NULL,            -- valeur effective avant ; vide si aucune
  new_value        text NOT NULL,
  reverted_to_file boolean NOT NULL,         -- « Revenir à la valeur du fichier » (RI6)
  changed_by       text NOT NULL,
  changed_by_name  text NOT NULL,
  changed_at       timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX installation_setting_change_setting_idx ON installation_setting_change (setting, id DESC);

ALTER TABLE installation_setting ENABLE ROW LEVEL SECURITY;
ALTER TABLE installation_setting_change ENABLE ROW LEVEL SECURITY;

-- Seul l'administrateur lit les réglages et leur historique. Il n'écrit que par
-- les fonctions admin_* ci-dessous ; aucune politique n'ouvre l'écriture directe.
CREATE POLICY installation_setting_select ON installation_setting FOR SELECT
  USING (current_user_is_admin());
CREATE POLICY installation_setting_change_select ON installation_setting_change FOR SELECT
  USING (current_user_is_admin());

-- Historique ineffaçable (RI11) : ni modification ni suppression, même par le
-- compte applicatif ou une fonction de la base ; TRUNCATE, qui échappe à la
-- RLS, est refusé aussi.
CREATE FUNCTION refuse_installation_setting_change_edit() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'l’historique des Réglages d’installation ne se modifie ni ne s’efface'
    USING ERRCODE = 'check_violation', CONSTRAINT = 'installation_setting_change_frozen';
END
$$;
CREATE TRIGGER installation_setting_change_frozen
  BEFORE UPDATE OR DELETE ON installation_setting_change
  FOR EACH ROW EXECUTE FUNCTION refuse_installation_setting_change_edit();
CREATE TRIGGER installation_setting_change_no_truncate
  BEFORE TRUNCATE ON installation_setting_change
  FOR EACH STATEMENT EXECUTE FUNCTION refuse_installation_setting_change_edit();

-- Remplacement par un administrateur, en son nom (admin_decider_name, migration
-- 0051). p_file_value : valeur du .env, que seule l'API connaît, pour noter
-- l'ancienne valeur effective quand le réglage n'était pas encore remplacé.
CREATE FUNCTION admin_set_installation_setting(p_setting text, p_value text, p_file_value text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  previous text;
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
  VALUES (p_setting, previous, p_value, false, current_app_user_id(), admin_decider_name());
END
$$;

-- Retour à la valeur du fichier (RI6) ; sans effet si le réglage n'est pas remplacé.
CREATE FUNCTION admin_revert_installation_setting(p_setting text, p_file_value text) RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE
  previous text;
BEGIN
  PERFORM require_admin();
  PERFORM pg_advisory_xact_lock(727004);
  DELETE FROM installation_setting WHERE setting = p_setting RETURNING value INTO previous;
  IF previous IS NULL THEN
    RETURN;
  END IF;
  INSERT INTO installation_setting_change (setting, old_value, new_value, reverted_to_file, changed_by, changed_by_name)
  VALUES (p_setting, previous, coalesce(p_file_value, ''), true, current_app_user_id(), admin_decider_name());
END
$$;

-- Valeur remplacée d'un réglage non secret, pour l'API hors de toute requête
-- d'administrateur (traitement de fond de l'assistant, présence de l'assistant).
-- Ne livre ni l'auteur ni l'historique. Null : la valeur du fichier s'applique.
CREATE FUNCTION installation_setting_value(p_setting text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT s.value FROM installation_setting s WHERE s.setting = p_setting AND p_setting IN ('assistantUrl')
$$;

-- Adresse de l'assistant notée au passage En cours : la demande se termine
-- auprès de cette adresse, même si un administrateur la change entre-temps (RI5).
-- Null pour les demandes passées En cours avant cette migration.
ALTER TABLE assistant_request ADD COLUMN hermes_url text;
