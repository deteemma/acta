-- Ticket 17 (assistant qui oriente le BA), revue : « Revenir sur ce choix » retire
-- la proposition de la liste des écartées de l'initiative (AO31), y compris là
-- où un avis précédent l'avait déjà écartée (même sorte, même titre). La seconde
-- barrière laisse donc effacer toute ligne de l'initiative au propriétaire ou au
-- contributeur, sur une initiative non archivée ; l'API ne le fait que depuis
-- l'avis en vigueur (AO30).
DROP POLICY orientation_rejected_proposal_delete ON orientation_rejected_proposal;
CREATE POLICY orientation_rejected_proposal_delete ON orientation_rejected_proposal FOR DELETE
  USING (has_initiative_role(initiative_id, 'contributor') AND NOT initiative_is_archived(initiative_id));
