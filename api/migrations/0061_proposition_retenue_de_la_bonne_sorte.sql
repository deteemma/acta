-- Ticket 16 (assistant qui oriente le BA), revue : la seconde barrière vérifie
-- aussi que la proposition retenue est dans l'avis, à cet index, et de la sorte
-- indiquée (AO26), comme la route de l'API.
DROP POLICY orientation_retained_proposal_insert ON orientation_retained_proposal;
CREATE POLICY orientation_retained_proposal_insert ON orientation_retained_proposal FOR INSERT
  WITH CHECK (has_initiative_role(initiative_id, 'contributor') AND NOT initiative_is_archived(initiative_id)
              AND retained_by = current_app_user_id()
              AND EXISTS (SELECT 1 FROM orientation_advice a
                          WHERE a.id = advice_id AND a.initiative_id = orientation_retained_proposal.initiative_id
                            AND a.guide_version = orientation_retained_proposal.guide_version
                            AND a.proposals -> proposal_index ->> 'kind' = orientation_retained_proposal.kind));
