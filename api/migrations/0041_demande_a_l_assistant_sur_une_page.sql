-- Demandes à l'assistant sur une page (carte « assistant », ticket 15 ; spécification
-- AS10, AS17, AS22). Règles dans @app/shared (createAssistantRequestSchema,
-- PAGE_COUNT, requestsOnPage), reproduites ici comme seconde barrière :
-- - nombre d'éléments choisis selon l'usage (AS10) ; Préparer un atelier et le
--   Gherkin, pas encore proposés, n'en acceptent aucun : les tickets 16 et 17
--   ajouteront leur nombre, ici et dans @app/shared ;
-- - pour Relire une page et la traçabilité, des pages distinctes de l'initiative,
--   lisibles par l'auteur (la RLS des pages s'applique au déclencheur) ;
-- - leurs références écrites par la base à la création, figées ensuite : l'avis
--   les nomme même après la suppression d'une page (« Données lues », AS22).
-- La première page est celle d'où part la demande : l'avis s'y range seulement
-- (décision de la responsable du 26.11.2026).

ALTER TABLE assistant_request
  ADD COLUMN element_references text[] NOT NULL DEFAULT '{}',
  ADD CONSTRAINT assistant_request_element_count CHECK (
    CASE usage
      WHEN 'review_page' THEN cardinality(element_ids) = 1
      WHEN 'check_traceability' THEN cardinality(element_ids) BETWEEN 1 AND 2
      ELSE cardinality(element_ids) = 0
    END
  );

-- À la création : pages de l'initiative, distinctes, références posées par la base.
CREATE FUNCTION assistant_request_elements() RETURNS trigger
LANGUAGE plpgsql AS $$
DECLARE
  refs text[];
BEGIN
  IF NEW.usage IN ('review_page', 'check_traceability') THEN
    IF cardinality(NEW.element_ids) <> (SELECT count(DISTINCT e) FROM unnest(NEW.element_ids) AS e) THEN
      RAISE EXCEPTION 'pages choisies en double'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_pages';
    END IF;
    SELECT array_agg(p.reference ORDER BY e.n) INTO refs
    FROM unnest(NEW.element_ids) WITH ORDINALITY AS e(id, n)
    JOIN page p ON p.id = e.id AND p.initiative_id = NEW.initiative_id;
    IF coalesce(cardinality(refs), 0) <> cardinality(NEW.element_ids) THEN
      RAISE EXCEPTION 'page choisie inconnue dans cette initiative'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_pages';
    END IF;
    -- Aucune page : le nombre d'éléments est refusé ensuite (assistant_request_element_count).
    NEW.element_references := coalesce(refs, '{}');
  ELSE
    NEW.element_references := '{}';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER assistant_request_elements
  BEFORE INSERT ON assistant_request FOR EACH ROW EXECUTE FUNCTION assistant_request_elements();

-- Mêmes règles qu'en migration 0039, plus : les références de l'élément sont figées.
CREATE OR REPLACE FUNCTION enforce_assistant_request() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.initiative_id <> OLD.initiative_id OR NEW.author_id <> OLD.author_id
     OR NEW.usage <> OLD.usage OR NEW.element_ids <> OLD.element_ids
     OR NEW.element_references <> OLD.element_references
     OR NEW.question IS DISTINCT FROM OLD.question OR NEW.mode <> OLD.mode OR NEW.locale <> OLD.locale
     OR NEW.created_at <> OLD.created_at THEN
    RAISE EXCEPTION 'une demande à l’assistant ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  IF NOT current_user_is_assistant_worker() AND (
       NEW.read_at IS DISTINCT FROM OLD.read_at
       OR NEW.timeout_minutes IS DISTINCT FROM OLD.timeout_minutes
       OR NEW.hermes_run_id IS DISTINCT FROM OLD.hermes_run_id
       OR NEW.advice IS DISTINCT FROM OLD.advice
       OR NEW.failure_reason IS DISTINCT FROM OLD.failure_reason) THEN
    RAISE EXCEPTION 'seul le traitement de fond fait avancer une demande à l’assistant'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  IF NOT (
    (OLD.status = 'pending' AND NEW.status IN ('running', 'failed', 'cancelled'))
    OR (OLD.status = 'running' AND NEW.status IN ('answered', 'failed', 'cancelled'))
  ) THEN
    RAISE EXCEPTION 'passage de statut refusé : % vers %', OLD.status, NEW.status
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_transition';
  END IF;
  IF NEW.status IN ('answered', 'failed', 'cancelled') THEN
    NEW.finished_at := now();
  END IF;
  RETURN NEW;
END
$$;
