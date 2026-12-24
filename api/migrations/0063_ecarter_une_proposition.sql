-- Écarter une proposition de l'avis d'orientation (carte « assistant qui oriente
-- le BA », ticket 17 ; spécification AO28 à AO31, AO57). Règles dans @app/shared
-- (assistant-proposals.ts : canRejectProposal ; roles.ts : rejectProposal),
-- reproduites ici comme seconde barrière :
-- - écarter, ou revenir sur ce choix : le droit de retenir (propriétaire ou
--   contributeur), sur une initiative non archivée, pour l'avis en vigueur ;
-- - une proposition retenue ne s'écarte pas, une proposition écartée ne se
--   retient pas tant qu'on n'est pas revenu sur ce choix.

-- Propositions écartées (AO28), avec leur sorte et leur titre : ensemble, elles
-- forment la liste des écartées de l'initiative (AO31), transmise à chaque nouvel
-- avis. Gardées quand l'avis est remplacé (AO30) ; « Revenir sur ce choix » efface
-- la ligne. La version du guide servira aux chiffres des guides (AO55, ticket 21).
CREATE TABLE orientation_rejected_proposal (
  advice_id      uuid NOT NULL,
  proposal_index integer NOT NULL CONSTRAINT orientation_rejected_proposal_index CHECK (proposal_index >= 0),
  initiative_id  uuid NOT NULL REFERENCES initiative (id) ON DELETE CASCADE,
  kind           text NOT NULL CONSTRAINT orientation_rejected_proposal_kind CHECK (kind IN (
    'stakeholder', 'need', 'requirement', 'question', 'risk', 'action')),
  title          text NOT NULL,
  guide_version  text NOT NULL,
  rejected_by    text NOT NULL DEFAULT current_app_user_id() REFERENCES app_user (id),
  rejected_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (advice_id, proposal_index)
);
CREATE INDEX orientation_rejected_proposal_initiative_idx ON orientation_rejected_proposal (initiative_id);

-- La proposition est dans l'avis en vigueur de l'initiative, à cet index, de
-- cette sorte, avec ce titre et cette version du guide.
CREATE FUNCTION orientation_proposal_matches(
  p_advice_id uuid, p_index integer, p_initiative_id uuid, p_kind text, p_title text, p_guide_version text
) RETURNS boolean
LANGUAGE sql STABLE AS $$
  SELECT EXISTS (
    SELECT 1 FROM orientation_advice a
    WHERE a.id = p_advice_id AND a.initiative_id = p_initiative_id AND a.guide_version = p_guide_version
      AND a.proposals -> p_index ->> 'kind' = p_kind AND a.proposals -> p_index ->> 'title' = p_title)
$$;

-- Tout membre voit ce qui est écarté (et le traitement de fond, lecteur de
-- l'initiative lue, la liste des écartées) ; propriétaire ou contributeur écarte
-- ou revient sur ce choix, dans l'avis en vigueur d'une initiative non archivée ;
-- personne ne modifie une proposition écartée.
ALTER TABLE orientation_rejected_proposal ENABLE ROW LEVEL SECURITY;
CREATE POLICY orientation_rejected_proposal_select ON orientation_rejected_proposal FOR SELECT
  USING (has_initiative_role(initiative_id, 'reader'));
CREATE POLICY orientation_rejected_proposal_insert ON orientation_rejected_proposal FOR INSERT
  WITH CHECK (has_initiative_role(initiative_id, 'contributor') AND NOT initiative_is_archived(initiative_id)
              AND rejected_by = current_app_user_id()
              AND orientation_proposal_matches(advice_id, proposal_index, initiative_id, kind, title, guide_version)
              AND NOT EXISTS (SELECT 1 FROM orientation_retained_proposal r
                              WHERE r.advice_id = orientation_rejected_proposal.advice_id
                                AND r.proposal_index = orientation_rejected_proposal.proposal_index));
CREATE POLICY orientation_rejected_proposal_delete ON orientation_rejected_proposal FOR DELETE
  USING (has_initiative_role(initiative_id, 'contributor') AND NOT initiative_is_archived(initiative_id)
         AND EXISTS (SELECT 1 FROM orientation_advice a WHERE a.id = advice_id AND a.initiative_id = orientation_rejected_proposal.initiative_id));

-- Une proposition écartée ne se retient pas (AO28) : politique de la migration
-- 0061, plus cette condition.
DROP POLICY orientation_retained_proposal_insert ON orientation_retained_proposal;
CREATE POLICY orientation_retained_proposal_insert ON orientation_retained_proposal FOR INSERT
  WITH CHECK (has_initiative_role(initiative_id, 'contributor') AND NOT initiative_is_archived(initiative_id)
              AND retained_by = current_app_user_id()
              AND EXISTS (SELECT 1 FROM orientation_advice a
                          WHERE a.id = advice_id AND a.initiative_id = orientation_retained_proposal.initiative_id
                            AND a.guide_version = orientation_retained_proposal.guide_version
                            AND a.proposals -> proposal_index ->> 'kind' = orientation_retained_proposal.kind)
              AND NOT EXISTS (SELECT 1 FROM orientation_rejected_proposal j
                              WHERE j.advice_id = orientation_retained_proposal.advice_id
                                AND j.proposal_index = orientation_retained_proposal.proposal_index));
