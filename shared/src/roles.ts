// Rôles et permissions : écrits une seule fois ici (ADR-0002), appliqués par
// les guards de l'API et reproduits par les politiques RLS (ADR-0006).

/** Rôles d'un membre sur une initiative (l'ENTITÉ PARTAGÉE d'ACTA). */
export const INITIATIVE_ROLES = ['owner', 'contributor', 'reader'] as const;
export type InitiativeRole = (typeof INITIATIVE_ROLES)[number];

/** Rôle global de l'application, porté par le jeton Keycloak (ADR-0005). */
export const APP_ADMIN_ROLE = 'administrateur';

const RANK: Record<InitiativeRole, number> = { reader: 1, contributor: 2, owner: 3 };

/** Vrai si `role` donne au moins les droits de `required`. */
export function hasAtLeast(role: InitiativeRole | null | undefined, required: InitiativeRole): boolean {
  return role != null && RANK[role] >= RANK[required];
}

/** Rôle minimal requis pour chaque action sur une initiative. */
export const INITIATIVE_PERMISSIONS = {
  view: 'reader',
  edit: 'contributor',
  editCode: 'owner',
  /** Archiver et désarchiver. */
  archive: 'owner',
  /** Inviter un membre. */
  manageMembers: 'owner',
  /**
   * Changer le rôle ou l'indication « BA de l'équipe » d'un membre, retirer un
   * membre ou quitter l'initiative : le détail est vérifié par checkTeamChange (team.ts).
   */
  changeTeam: 'reader',
  delete: 'owner',
  /** Créer, modifier et supprimer une action (ticket 07). */
  editActions: 'contributor',
  /** Créer, modifier et supprimer une partie prenante (ticket 08). */
  editStakeholders: 'contributor',
  /** Créer, modifier et supprimer un besoin (ticket 09). */
  editNeeds: 'contributor',
  /** Créer, modifier (statut compris) et supprimer une exigence (ticket 10). */
  editRequirements: 'contributor',
  /** Écarter une suggestion de l'encart « Actions suggérées », pour toute l'équipe (ticket 14). */
  dismissSuggestedActions: 'contributor',
  /** Créer, modifier, déplacer, réordonner et supprimer une page (phase 2, ticket 22). */
  editPages: 'contributor',
  /** Créer et retirer un lien entre tickets, ou d'un ticket vers un besoin ou une exigence (phase 2, ticket 19). */
  editLinks: 'contributor',
  /**
   * Commenter, et modifier ou supprimer ses propres commentaires (phase 2, ticket 20) ;
   * le détail est vérifié par canEditComment et canDeleteComment (comments.ts).
   */
  comment: 'contributor',
  /** Supprimer le commentaire d'un autre membre (phase 2, ticket 20). */
  deleteAnyComment: 'owner',
  /**
   * Ajouter, renommer et supprimer une pièce jointe, sur n'importe quel fichier du
   * ticket (phase 2, ticket 21) ; tout membre l'ouvre et la télécharge (`view`).
   */
  editAttachments: 'contributor',
  /** Créer, modifier, ordonner et supprimer les scénarios Gherkin d'une exigence (phase 3, D17). */
  editScenarios: 'contributor',
  /** Activer ou désactiver l'Extension Agile sur l'initiative (Extension Agile, D11). */
  toggleAgileExtension: 'owner',
  /**
   * Poser une demande à l'assistant, initiative archivée comprise (AS1, AS40) ; il
   * faut aussi un compte actif et l'assistant installé (vérifiés par l'API et la RLS).
   */
  askAssistant: 'reader',
  /**
   * Voir ses propres demandes à l'assistant (AS9, AS40) : seulement celles dont on
   * est l'auteur, jamais celles des autres membres ; l'administrateur n'en voit aucune.
   */
  viewAssistantRequests: 'reader',
  /**
   * Annuler sa propre demande non terminée (AS6, AS40) : seulement l'auteur ; la
   * base refuse toute autre demande (migration 0039).
   */
  cancelAssistantRequest: 'reader',
  /**
   * Effacer définitivement sa propre demande, ou toutes ses demandes de
   * l'initiative (AS9, AS40) : seulement l'auteur ; la base refuse toute autre
   * suppression (migration 0045).
   */
  eraseAssistantRequest: 'reader',
  /**
   * Ouvrir la carte de sa propre demande Répondue ou Échouée, ce qui la marque
   * comme lue (AS23, AS40) : seulement l'auteur ; la base refuse tout autre
   * marquage (migration 0046).
   */
  openAssistantAdvice: 'reader',
  /**
   * Lire l'avis d'orientation (AO57, ADR-0034) : tout membre, initiative archivée
   * comprise ; l'administrateur seulement comme membre. Personne ne l'écrit ni ne
   * l'efface : seul le traitement de fond le produit (migration 0058).
   */
  viewOrientationAdvice: 'reader',
  /**
   * Écarter une proposition de l'avis d'orientation ou de la conclusion de sa propre
   * séance, ou revenir sur ce choix (AO28, AO29, AO32, AO57) : le droit de créer
   * l'élément à la main, propriétaire ou contributeur quelle que soit la sorte
   * (canRejectProposal), sur une initiative non archivée ; jamais un lecteur
   * (migrations 0063 et 0065).
   */
  rejectProposal: 'contributor',
  /**
   * Lancer, poursuivre et conclure sa séance de questionnement (AO34, AO57) : propriétaire ou
   * contributeur, initiative non archivée ; il faut aussi un compte actif (vérifié par la RLS).
   */
  conductQuestioningSession: 'contributor',
  /**
   * Lire sa propre séance et marquer un tour comme lu (AO40, AO57) : seulement son
   * auteur, encore membre ; ni les autres membres, ni l'administrateur (migration 0059).
   */
  viewQuestioningSession: 'reader',
  /** Effacer la note d'une de ses séances (AO48, AO57) : son auteur, encore membre, initiative archivée comprise (migration 0065). */
  eraseSessionNote: 'reader',
  /**
   * Abandonner sa séance ouverte (AO41, AO43, AO57) : son auteur, encore membre, même
   * devenu lecteur, initiative archivée comprise (migration 0066).
   */
  abandonQuestioningSession: 'reader',
  /**
   * Effacer définitivement une de ses séances, avec sa conclusion et sa note (AO43,
   * AO45, AO57) : son auteur, encore membre, initiative archivée comprise (migration 0066).
   */
  eraseQuestioningSession: 'reader',
} as const satisfies Record<string, InitiativeRole>;

export type InitiativeAction = keyof typeof INITIATIVE_PERMISSIONS;

/**
 * Une initiative archivée est en lecture seule : on peut seulement la désarchiver,
 * la supprimer ou la quitter (changeTeam, restreint au départ par checkTeamChange).
 */
const ALLOWED_WHEN_ARCHIVED: readonly InitiativeAction[] = [
  'view',
  'archive',
  'delete',
  'changeTeam',
  // L'assistant lit l'initiative sans la modifier (AS1).
  'askAssistant',
  'viewAssistantRequests',
  'cancelAssistantRequest',
  'eraseAssistantRequest',
  'openAssistantAdvice',
  // L'avis d'orientation reste lisible (AO16).
  'viewOrientationAdvice',
  // Sa propre séance reste lisible, et peut être abandonnée ou effacée (AO43).
  'viewQuestioningSession',
  'eraseSessionNote',
  'abandonQuestioningSession',
  'eraseQuestioningSession',
];

export function can(
  role: InitiativeRole | null | undefined,
  action: InitiativeAction,
  initiative: { archived: boolean } = { archived: false },
): boolean {
  return initiativeAccessRefusal(role, action, initiative) === null;
}

/**
 * Raisons du refus d'une action sur une initiative, distinguées par l'API (HL20) :
 * - `notFound` (404) : non-membre ; il n'apprend pas que l'initiative existe ;
 * - `initiativeArchived` (403, code dans `refusal`, que le téléphone reconnaît) :
 *   l'archivage interdit l'action ; vérifié avant le rôle ;
 * - `forbidden` (403 sans code) : rôle insuffisant.
 */
export const INITIATIVE_ACCESS_REFUSALS = ['notFound', 'initiativeArchived', 'forbidden'] as const;
export type InitiativeAccessRefusal = (typeof INITIATIVE_ACCESS_REFUSALS)[number];

/** Raison du refus (voir INITIATIVE_ACCESS_REFUSALS) ; null : l'action est permise. */
export function initiativeAccessRefusal(
  role: InitiativeRole | null | undefined,
  action: InitiativeAction,
  initiative: { archived: boolean },
): InitiativeAccessRefusal | null {
  if (!role) return 'notFound';
  if (initiative.archived && !ALLOWED_WHEN_ARCHIVED.includes(action)) return 'initiativeArchived';
  return hasAtLeast(role, INITIATIVE_PERMISSIONS[action]) ? null : 'forbidden';
}
