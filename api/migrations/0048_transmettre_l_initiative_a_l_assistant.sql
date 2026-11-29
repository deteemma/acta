-- Transmettre l'initiative, ou seulement la page (carte « assistant », ticket 22 ;
-- spécification AS41). Règle dans @app/shared (createAssistantRequestSchema,
-- initiativeIsOptional), reproduite ici comme seconde barrière :
-- - par défaut, l'initiative est transmise ; seules Relire une page et la
--   traçabilité peuvent ne pas la transmettre ;
-- - le choix est figé à la création, comme le mode de réponse.

ALTER TABLE assistant_request
  ADD COLUMN initiative_sent boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT assistant_request_initiative_sent CHECK (
    initiative_sent OR usage IN ('review_page', 'check_traceability')
  );

CREATE FUNCTION assistant_request_initiative_sent_frozen() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.initiative_sent <> OLD.initiative_sent THEN
    RAISE EXCEPTION 'une demande à l’assistant ne se modifie pas'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_frozen';
  END IF;
  RETURN NEW;
END
$$;
CREATE TRIGGER assistant_request_initiative_sent_frozen
  BEFORE UPDATE ON assistant_request FOR EACH ROW EXECUTE FUNCTION assistant_request_initiative_sent_frozen();
