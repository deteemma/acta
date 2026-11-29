-- Effacement des demandes à l'assistant par leur auteur (ticket 19 ; spécification
-- AS9, AS34, AS40 ; ADR-0006). Règle dans @app/shared (roles.ts : eraseAssistantRequest ;
-- assistant-requests.ts : erasingCancelsFirst), reproduite ici comme seconde barrière.
--
-- L'auteur, encore membre de l'initiative (lecteur compris, archivée comprise),
-- efface définitivement sa demande et son avis, sans trace : les chiffres de
-- l'administration ne la comptent plus (AS34). Une demande non terminée est
-- d'abord annulée (migration 0039) : la base n'efface qu'une demande terminée,
-- pour que le travail s'arrête chez Hermes avant que la demande disparaisse.
-- Un autre membre et l'administrateur ne la voient pas, donc ne l'effacent pas (AS9).
-- L'initiative supprimée emporte toujours ses demandes (migration 0038, ON DELETE CASCADE).

CREATE POLICY assistant_request_erase_by_author ON assistant_request FOR DELETE
  USING (
    author_id = current_app_user_id()
    AND has_initiative_role(initiative_id, 'reader')
    AND status IN ('answered', 'failed', 'cancelled')
  );
