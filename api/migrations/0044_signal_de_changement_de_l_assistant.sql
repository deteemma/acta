-- Signal « L'initiative a changé depuis cet avis » (carte « assistant », ticket 18 ;
-- spécification AS11, AS19). Règle dans @app/shared (assistant-changes.ts :
-- readElements, assistantChanges), reproduite ici comme seconde barrière :
-- - au passage En cours, le traitement de fond note l'empreinte de chaque élément
--   transmis, avec la date de lecture ; elle est figée ensuite ;
-- - la question libre ne transmet rien (AS11) : elle n'en a jamais.
-- Les demandes passées En cours avant ce ticket n'en ont pas : leur avis n'a pas de signal.

ALTER TABLE assistant_request
  ADD COLUMN read_elements jsonb,
  ADD CONSTRAINT assistant_request_read_elements CHECK (
    read_elements IS NULL OR (usage <> 'free_question' AND read_at IS NOT NULL AND jsonb_typeof(read_elements) = 'array')
  );

-- Mêmes règles qu'en migration 0041, plus : les empreintes, posées par le seul
-- traitement de fond au passage En cours, ne changent plus ensuite.
CREATE OR REPLACE FUNCTION enforce_assistant_request() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.id <> OLD.id OR NEW.initiative_id <> OLD.initiative_id OR NEW.author_id <> OLD.author_id
     OR NEW.usage <> OLD.usage OR NEW.element_ids <> OLD.element_ids
     OR NEW.element_references <> OLD.element_references
     OR NEW.question IS DISTINCT FROM OLD.question OR NEW.mode <> OLD.mode OR NEW.locale <> OLD.locale
     OR NEW.created_at <> OLD.created_at
     OR (OLD.status <> 'pending' AND NEW.read_elements IS DISTINCT FROM OLD.read_elements) THEN
    RAISE EXCEPTION 'une demande à l’assistant ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  IF NOT current_user_is_assistant_worker() AND (
       NEW.read_at IS DISTINCT FROM OLD.read_at
       OR NEW.read_elements IS DISTINCT FROM OLD.read_elements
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
