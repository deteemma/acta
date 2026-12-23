-- Retenir une proposition de l'avis d'orientation (carte « assistant qui oriente
-- le BA », ticket 16 ; spécification AO25 à AO27, AO29, AO57). Règles dans
-- @app/shared (assistant-proposals.ts : canRetainProposal ; proposal-origin.ts),
-- reproduites ici comme seconde barrière :
-- - retenir, c'est créer l'élément avec le droit de création habituel, sur une
--   initiative non archivée ; une proposition ne se retient qu'une fois ;
-- - l'élément créé garde la version du guide qui l'a proposé : c'est la mention
--   fixe « proposé par l'assistant », que rien ne modifie ni ne pose à la main.

-- Identifiant de l'avis, renouvelé par le traitement de fond quand un nouvel avis
-- remplace le précédent : les propositions retenues désignent celles de cet avis.
ALTER TABLE orientation_advice ADD COLUMN id uuid NOT NULL DEFAULT gen_random_uuid();
ALTER TABLE orientation_advice ADD CONSTRAINT orientation_advice_id_key UNIQUE (id);

-- Propositions retenues (AO26). Gardées quand l'avis est remplacé : elles
-- nourriront les chiffres des guides (AO55, ticket 21). Pas de clé étrangère vers
-- l'élément : supprimé, il laisse sa ligne, et la carte dit « élément supprimé ».
CREATE TABLE orientation_retained_proposal (
  advice_id      uuid NOT NULL,
  proposal_index integer NOT NULL CONSTRAINT orientation_retained_proposal_index CHECK (proposal_index >= 0),
  initiative_id  uuid NOT NULL REFERENCES initiative (id) ON DELETE CASCADE,
  kind           text NOT NULL CONSTRAINT orientation_retained_proposal_kind CHECK (kind IN (
    'stakeholder', 'need', 'requirement', 'question', 'risk', 'action')),
  -- Version du guide qui l'a proposée (AO27, AO51).
  guide_version  text NOT NULL,
  element_id     uuid NOT NULL UNIQUE,
  retained_by    text NOT NULL DEFAULT current_app_user_id() REFERENCES app_user (id),
  retained_at    timestamptz NOT NULL DEFAULT now(),
  -- Une proposition ne se retient qu'une fois (AO26).
  PRIMARY KEY (advice_id, proposal_index)
);
CREATE INDEX orientation_retained_proposal_initiative_idx ON orientation_retained_proposal (initiative_id);

-- Tout membre voit ce qui est retenu ; propriétaire ou contributeur retient, sur
-- une initiative non archivée, pour un avis de cette initiative ; personne ne
-- modifie ni n'efface une proposition retenue.
ALTER TABLE orientation_retained_proposal ENABLE ROW LEVEL SECURITY;
CREATE POLICY orientation_retained_proposal_select ON orientation_retained_proposal FOR SELECT
  USING (has_initiative_role(initiative_id, 'reader'));
CREATE POLICY orientation_retained_proposal_insert ON orientation_retained_proposal FOR INSERT
  WITH CHECK (has_initiative_role(initiative_id, 'contributor') AND NOT initiative_is_archived(initiative_id)
              AND retained_by = current_app_user_id()
              AND EXISTS (SELECT 1 FROM orientation_advice a
                          WHERE a.id = advice_id AND a.initiative_id = orientation_retained_proposal.initiative_id
                            AND a.guide_version = orientation_retained_proposal.guide_version));

-- Mention « proposé par l'assistant » (AO27) : la version du guide, posée à la
-- création seulement ; null pour un élément créé à la main.
ALTER TABLE stakeholder ADD COLUMN assistant_guide_version text;
ALTER TABLE need ADD COLUMN assistant_guide_version text;
ALTER TABLE requirement ADD COLUMN assistant_guide_version text;
ALTER TABLE ticket ADD COLUMN assistant_guide_version text;

-- Non modifiable.
CREATE FUNCTION keep_assistant_guide_version() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  NEW.assistant_guide_version := OLD.assistant_guide_version;
  RETURN NEW;
END
$$;
CREATE TRIGGER stakeholder_keep_assistant_guide_version
  BEFORE UPDATE ON stakeholder FOR EACH ROW EXECUTE FUNCTION keep_assistant_guide_version();
CREATE TRIGGER need_keep_assistant_guide_version
  BEFORE UPDATE ON need FOR EACH ROW EXECUTE FUNCTION keep_assistant_guide_version();
CREATE TRIGGER requirement_keep_assistant_guide_version
  BEFORE UPDATE ON requirement FOR EACH ROW EXECUTE FUNCTION keep_assistant_guide_version();
CREATE TRIGGER ticket_keep_assistant_guide_version
  BEFORE UPDATE ON ticket FOR EACH ROW EXECUTE FUNCTION keep_assistant_guide_version();

-- Jamais posée à la main : à la fin de la transaction, l'élément mentionné est
-- celui d'une proposition retenue, de la même version du guide.
CREATE FUNCTION check_assistant_proposed_element() RETURNS trigger
LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.assistant_guide_version IS NOT NULL AND NOT EXISTS (
    SELECT 1 FROM orientation_retained_proposal
    WHERE element_id = NEW.id AND guide_version = NEW.assistant_guide_version
  ) THEN
    RAISE EXCEPTION 'élément « proposé par l''assistant » sans proposition retenue'
      USING ERRCODE = 'check_violation', CONSTRAINT = 'assistant_proposed_element';
  END IF;
  RETURN NULL;
END
$$;
CREATE CONSTRAINT TRIGGER stakeholder_assistant_proposed AFTER INSERT ON stakeholder
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_assistant_proposed_element();
CREATE CONSTRAINT TRIGGER need_assistant_proposed AFTER INSERT ON need
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_assistant_proposed_element();
CREATE CONSTRAINT TRIGGER requirement_assistant_proposed AFTER INSERT ON requirement
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_assistant_proposed_element();
CREATE CONSTRAINT TRIGGER ticket_assistant_proposed AFTER INSERT ON ticket
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION check_assistant_proposed_element();
