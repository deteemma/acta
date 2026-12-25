-- Écarter une proposition (AO28) : « Écartée par {nom} » garde le nom de qui l'a
-- écartée, même après son départ de l'initiative, comme les auteurs des tickets,
-- des pages et des scénarios (0034). Une séance n'est pas concernée : seul son
-- auteur en voit les propositions écartées.
CREATE FUNCTION appears_in_my_rejected_proposals(p_user_id text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM orientation_rejected_proposal r
    JOIN initiative_member mine ON mine.initiative_id = r.initiative_id
    WHERE mine.user_id = current_app_user_id() AND r.rejected_by = p_user_id
  )
$$;
DROP POLICY app_user_select ON app_user;
CREATE POLICY app_user_select ON app_user FOR SELECT
  USING (id = current_app_user_id() OR shares_initiative_with(id) OR appears_in_my_owner_designations(id)
         OR appears_in_my_tickets(id) OR appears_in_my_stakeholders(id) OR appears_in_my_needs(id)
         OR appears_in_my_requirements(id) OR appears_in_my_pages(id) OR appears_in_my_comments(id)
         OR appears_in_my_attachments(id) OR appears_in_my_scenarios(id) OR appears_in_my_rejected_proposals(id));
