// Modifier une action sur le téléphone (modification hors ligne HL36 à HL40) :
// qui voit « Modifier », et ce qui part. Le formulaire du mobile ne touche qu'à
// quatre champs : titre, statut, échéance, description.
import type { ActionDto, UpdateActionInput } from './actions.js';
import { can } from './roles.js';

/**
 * Ce que la fiche propose (HL39) :
 * - `edit` : le bouton « Modifier » (propriétaire ou contributeur, initiative non archivée) ;
 * - `readerNote` : la note « Vous êtes lecteur de cette initiative… » ;
 * - `none` : ni l'un ni l'autre (initiative archivée : la fiche dit déjà « Archivée »).
 * Le rôle est le dernier connu du téléphone.
 */
export function actionEditAccess(action: {
  initiative: Pick<ActionDto['initiative'], 'myRole' | 'archived'>;
}): 'edit' | 'readerNote' | 'none' {
  const { myRole, archived } = action.initiative;
  if (archived) return 'none';
  return can(myRole, 'editActions', { archived: false }) ? 'edit' : 'readerNote';
}

/** Champs du formulaire ; la description en texte brut, vide s'il n'y en a pas (HL37). */
export interface ActionEditDraft {
  title: string;
  status: string;
  /** AAAA-MM-JJ ; null : « Sans échéance ». */
  dueDate: string | null;
  description: string;
}

type EditedFields = Pick<ActionDto, 'title' | 'status' | 'dueDate' | 'description'>;

/** Formulaire rempli avec l'action affichée. */
export function actionEditDraft(action: EditedFields): ActionEditDraft {
  return { title: action.title, status: action.status, dueDate: action.dueDate, description: action.description ?? '' };
}

/**
 * Champs qui diffèrent de l'action affichée : seuls ceux-là partent (HL40,
 * HL48). Vide : « Enregistrer » reste grisé (HL38).
 */
export function actionChanges(action: EditedFields, draft: ActionEditDraft): UpdateActionInput {
  const before = actionEditDraft(action);
  const changes: UpdateActionInput = {};
  if (draft.title !== before.title) changes.title = draft.title;
  if (draft.status !== before.status) changes.status = draft.status;
  if (draft.dueDate !== before.dueDate) changes.dueDate = draft.dueDate;
  if (draft.description !== before.description) changes.description = draft.description;
  return changes;
}
