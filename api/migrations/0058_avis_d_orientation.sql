-- Avis d'orientation de l'assistant (carte « assistant qui oriente le BA »,
-- ticket 14 ; spécification AO7 à AO20, AO57 ; ADR-0034, ADR-0035). Règles dans
-- @app/shared (orientation-advice.ts, roles.ts : viewOrientationAdvice),
-- reproduites ici comme seconde barrière :
-- - un avis par initiative, le dernier réussi, lisible de tous ses membres, que
--   personne n'efface ; seul le traitement de fond de l'API l'écrit (AO16) ;
-- - la file et les passages de nuit ne sont visibles que du traitement de fond ;
-- - l'avis n'a pas d'auteur : ACTA lit l'initiative comme un de ses lecteurs (AO11).

-- Lecture sans auteur (AO11) ---------------------------------------------------
-- Initiative que lit la transaction en cours (DatabaseService.asOrientationReader).
-- Sans effet dès qu'une personne est connue : il ne donne jamais de droit à un utilisateur.
CREATE FUNCTION orientation_reader_initiative() RETURNS uuid
LANGUAGE sql STABLE AS $$
  SELECT CASE WHEN current_app_user_id() IS NULL
    THEN nullif(current_setting('app.orientation_initiative_id', true), '')::uuid END
$$;

-- Même règle qu'en migration 0001, plus : lecteur de la seule initiative lue pour
-- l'avis. Ce qui appartient à une personne (demandes à l'assistant) exige en plus
-- d'être cette personne : il reste invisible.
CREATE OR REPLACE FUNCTION current_initiative_role(p_initiative_id uuid) RETURNS initiative_role
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT role FROM initiative_member
  WHERE initiative_id = p_initiative_id AND user_id = current_app_user_id()
  UNION ALL
  SELECT 'reader'::initiative_role WHERE p_initiative_id = orientation_reader_initiative()
$$;

-- Noms lus pour l'avis : membres de l'initiative et responsables de ses tickets,
-- même partis, comme les voit chaque membre (AO12).
CREATE FUNCTION is_named_for_orientation(p_user_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (SELECT 1 FROM initiative_member
                 WHERE initiative_id = orientation_reader_initiative() AND user_id = p_user_id)
      OR EXISTS (SELECT 1 FROM ticket
                 WHERE initiative_id = orientation_reader_initiative() AND assignee_id = p_user_id)
$$;
CREATE POLICY app_user_orientation_select ON app_user FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL AND is_named_for_orientation(id));

-- Référentiels, identiques pour tous.
CREATE POLICY babok_knowledge_area_orientation_select ON babok_knowledge_area FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY babok_task_orientation_select ON babok_task FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY babok_technique_orientation_select ON babok_technique FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY babok_task_technique_orientation_select ON babok_task_technique FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY agile_principle_orientation_select ON agile_principle FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY agile_horizon_orientation_select ON agile_horizon FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY agile_technique_orientation_select ON agile_technique FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);
CREATE POLICY agile_technique_horizon_orientation_select ON agile_technique_horizon FOR SELECT
  USING (orientation_reader_initiative() IS NOT NULL);

-- Initiatives à examiner au passage de nuit (AO7) : leurs seuls identifiants, pour
-- le seul traitement de fond ; leur contenu se lit une par une, comme un lecteur.
CREATE FUNCTION orientation_initiatives() RETURNS SETOF uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM initiative
  WHERE current_user_is_assistant_worker() AND archived_at IS NULL
  ORDER BY created_at, id
$$;

-- L'avis d'une initiative (AO16, AO17) -----------------------------------------
CREATE TABLE orientation_advice (
  -- Un seul avis par initiative ; il disparaît avec elle.
  initiative_id uuid PRIMARY KEY REFERENCES initiative (id) ON DELETE CASCADE,
  read_at       timestamptz NOT NULL,
  -- Langue de rédaction (AO14), celle des empreintes comparées ensuite.
  locale        text NOT NULL CONSTRAINT orientation_advice_locale CHECK (locale IN ('fr', 'en')),
  guide_version text NOT NULL,
  situation     text NOT NULL,
  theme         integer NOT NULL CONSTRAINT orientation_advice_theme CHECK (theme BETWEEN 1 AND 8),
  theme_reason  text NOT NULL,
  to_do         jsonb NOT NULL CONSTRAINT orientation_advice_to_do CHECK (jsonb_typeof(to_do) = 'array'),
  proposals     jsonb NOT NULL CONSTRAINT orientation_advice_proposals CHECK (jsonb_typeof(proposals) = 'array'),
  -- Empreintes des éléments lus (AO8, AO19) ; jamais renvoyées aux membres.
  read_elements jsonb NOT NULL CONSTRAINT orientation_advice_read_elements CHECK (jsonb_typeof(read_elements) = 'array')
);
ALTER TABLE orientation_advice ENABLE ROW LEVEL SECURITY;

-- Tout membre, lecteur et initiative archivée compris ; jamais l'administrateur
-- non membre. Aucune politique de suppression : personne ne l'efface (AO16).
CREATE POLICY orientation_advice_select ON orientation_advice FOR SELECT
  USING (has_initiative_role(initiative_id, 'reader') OR current_user_is_assistant_worker());
CREATE POLICY orientation_advice_insert ON orientation_advice FOR INSERT
  WITH CHECK (current_user_is_assistant_worker());
CREATE POLICY orientation_advice_update ON orientation_advice FOR UPDATE
  USING (current_user_is_assistant_worker()) WITH CHECK (current_user_is_assistant_worker());

-- File des avis (AO7, AO9) et passages de nuit ---------------------------------
CREATE TABLE orientation_night (
  -- Jour du passage, à l'heure du serveur : un par jour au plus.
  night      date PRIMARY KEY,
  started_at timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE orientation_night ENABLE ROW LEVEL SECURITY;
CREATE POLICY orientation_night_select ON orientation_night FOR SELECT
  USING (current_user_is_assistant_worker());
CREATE POLICY orientation_night_insert ON orientation_night FOR INSERT
  WITH CHECK (current_user_is_assistant_worker());

-- Gardés une fois terminés : ils nourriront les chiffres de l'administration (ticket 21).
CREATE TABLE orientation_job (
  id            uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  initiative_id uuid NOT NULL REFERENCES initiative (id) ON DELETE CASCADE,
  night         date NOT NULL REFERENCES orientation_night (night),
  status        text NOT NULL DEFAULT 'pending' CONSTRAINT orientation_job_status CHECK (status IN (
    'pending', 'running', 'succeeded', 'failed')),
  created_at    timestamptz NOT NULL DEFAULT now(),
  read_at       timestamptz,
  finished_at   timestamptz,
  -- Délai applicable, celui en vigueur au début du traitement (AO6).
  timeout_minutes integer,
  -- « dataTooLarge » servira au ticket 15 (AO6).
  failure_reason text CONSTRAINT orientation_job_failure_reason CHECK (failure_reason IN (
    'timeout', 'unavailable', 'noAnswer', 'dataTooLarge')),
  -- Un avis par nuit et par initiative au plus (AO7).
  CONSTRAINT orientation_job_one_per_night UNIQUE (initiative_id, night),
  CONSTRAINT orientation_job_state CHECK (
    CASE status
      WHEN 'pending' THEN read_at IS NULL AND finished_at IS NULL AND failure_reason IS NULL
      WHEN 'running' THEN read_at IS NOT NULL AND timeout_minutes IS NOT NULL AND finished_at IS NULL AND failure_reason IS NULL
      WHEN 'succeeded' THEN read_at IS NOT NULL AND finished_at IS NOT NULL AND failure_reason IS NULL
      WHEN 'failed' THEN finished_at IS NOT NULL AND failure_reason IS NOT NULL
    END
  )
);
CREATE UNIQUE INDEX orientation_job_one_unfinished ON orientation_job (initiative_id)
  WHERE status IN ('pending', 'running');
CREATE INDEX orientation_job_queue_idx ON orientation_job (created_at, id) WHERE status = 'pending';

ALTER TABLE orientation_job ENABLE ROW LEVEL SECURITY;
CREATE POLICY orientation_job_select ON orientation_job FOR SELECT
  USING (current_user_is_assistant_worker());
CREATE POLICY orientation_job_insert ON orientation_job FOR INSERT
  WITH CHECK (current_user_is_assistant_worker() AND status = 'pending');
CREATE POLICY orientation_job_update ON orientation_job FOR UPDATE
  USING (current_user_is_assistant_worker()) WITH CHECK (current_user_is_assistant_worker());
-- Retiré de la file seulement : initiative archivée avant son tour (AO7).
CREATE POLICY orientation_job_delete ON orientation_job FOR DELETE
  USING (current_user_is_assistant_worker() AND status = 'pending');
