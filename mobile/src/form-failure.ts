// Échec affiché sous un formulaire du mobile (fiche d'action, création rapide,
// nouvelle initiative). Gardé tel quel, et non comme texte, pour suivre un
// changement de langue ; chaque formulaire n'en reçoit que les cas qu'il connaît.

/** Saisie refusée par le schéma partagé (@app/shared) avant tout envoi. */
export type InvalidInput = { kind: 'invalid' };
/** Création en attente partie (ou refusée) pendant sa correction : rien n'est corrigé (HL50). */
export type AlreadySent = { kind: 'alreadySent' };
/** Échec d'un envoi ou d'un enregistrement sur le téléphone, avec l'erreur d'origine. */
export type SendError = { kind: 'error'; error: unknown };

export type FormFailure = InvalidInput | AlreadySent | SendError;

export const invalidInput: InvalidInput = { kind: 'invalid' };
export const alreadySent: AlreadySent = { kind: 'alreadySent' };
export const sendError = (error: unknown): SendError => ({ kind: 'error', error });
