-- Préparer un atelier (carte « assistant », ticket 16 ; spécification AS10, AS17,
-- AS22). Règles dans @app/shared (createAssistantRequestSchema, ACTION_USAGES,
-- requestsOnAction), reproduites ici comme seconde barrière :
-- - une action, et une seule (AS10) ; le Gherkin, pas encore proposé, n'accepte
--   toujours aucun élément : le ticket 17 ajoutera son nombre ;
-- - un ticket Action de l'initiative, lisible par l'auteur (la RLS des tickets
--   s'applique au déclencheur), à un statut non fermé à la création ; fermé
--   ensuite, la demande se poursuit (AS17) ;
-- - sa référence écrite par la base à la création, figée ensuite (migration 0041).

ALTER TABLE assistant_request
  DROP CONSTRAINT assistant_request_element_count,
  ADD CONSTRAINT assistant_request_element_count CHECK (
    CASE usage
      WHEN 'review_page' THEN cardinality(element_ids) = 1
      WHEN 'check_traceability' THEN cardinality(element_ids) BETWEEN 1 AND 2
      WHEN 'prepare_workshop' THEN cardinality(element_ids) = 1
      ELSE cardinality(element_ids) = 0
    END
  );

-- À la création : pages de l'initiative (migration 0041), ou action non fermée de l'initiative.
CREATE OR REPLACE FUNCTION assistant_request_elements() RETURNS trigger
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
  ELSIF NEW.usage = 'prepare_workshop' THEN
    SELECT array_agg(t.reference) INTO refs
    FROM unnest(NEW.element_ids) AS e(id)
    JOIN ticket t ON t.id = e.id AND t.initiative_id = NEW.initiative_id AND t.type = 'action'
    JOIN ticket_status s ON s.type = t.type AND s.code = t.status AND NOT s.closed;
    IF coalesce(cardinality(refs), 0) <> cardinality(NEW.element_ids) THEN
      RAISE EXCEPTION 'action non fermée inconnue dans cette initiative'
        USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_request_elements_action';
    END IF;
    -- Aucune action : le nombre d'éléments est refusé ensuite (assistant_request_element_count).
    NEW.element_references := coalesce(refs, '{}');
  ELSE
    NEW.element_references := '{}';
  END IF;
  RETURN NEW;
END
$$;
