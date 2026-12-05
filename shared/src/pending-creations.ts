// Créations en attente du mobile (spécification hors-ligne HL15 à HL21, HL23) :
// actions créées sans réseau, gardées sur le téléphone et envoyées à l'API au
// retour du réseau, une à la fois, dans l'ordre de saisie.
import { ACTION_STATUSES, type ActionDto } from './actions.js';
import type { MemberNameDto } from './schemas.js';

/**
 * Raisons d'un refus, chacune avec son texte (HL20) :
 * - `noAccess` : accès retiré, ou initiative supprimée (404, l'API ne les distingue pas) ;
 * - `noLongerAllowed` : rôle passé à lecteur (403) ;
 * - `archived` : initiative archivée (403 avec le code `initiativeArchived`) ;
 * - `refused` : tout autre refus, en principe impossible (titre ou tâche invalide, identifiant déjà pris).
 */
export const CREATION_REFUSAL_REASONS = ['noAccess', 'noLongerAllowed', 'archived', 'refused'] as const;
export type CreationRefusalReason = (typeof CREATION_REFUSAL_REASONS)[number];

/** Initiative telle qu'au moment de la saisie : rappelée par son code et son nom (HL17, HL20). */
export interface PendingInitiative {
  id: string;
  code: string;
  name: string;
}

/** Action saisie sans réseau, en attente d'envoi (création rapide : initiative, titre, tâche). */
export interface PendingCreation {
  /** Identifiant de l'action, donné par le téléphone (UUID, HL18). */
  id: string;
  initiative: PendingInitiative;
  title: string;
  taskId: string;
  /** Heure de saisie sur le téléphone : ordre d'envoi (HL19). */
  savedAt: string;
}

/** Création refusée par le serveur : elle a quitté le téléphone, il reste son avis (HL20, HL23). */
export interface RefusedCreation {
  id: string;
  title: string;
  initiative: PendingInitiative;
  reason: CreationRefusalReason;
}

/** Créations en attente gardées sur le téléphone, et refus pas encore lus. */
export interface PendingCreations {
  /** Utilisateur à qui elles appartiennent (`sub` du jeton). */
  owner: string;
  pending: PendingCreation[];
  /** Refus non lus, affichés jusqu'à « Compris » (HL23). */
  refused: RefusedCreation[];
  /** Actions envoyées depuis le début de l'envoi où sont survenus les refus non lus (HL23). */
  sent: number;
}

/**
 * Ajoute une création en attente. Si le téléphone garde celles d'un autre
 * utilisateur (cas que la connexion empêche, HL12), elles ne s'y mêlent pas.
 */
export function addPendingCreation(
  state: PendingCreations | null,
  owner: string,
  creation: PendingCreation,
): PendingCreations {
  const mine = state?.owner === owner ? state : { owner, pending: [], refused: [], sent: 0 };
  return { ...mine, pending: [...mine.pending, creation] };
}

/** Prochaine création à envoyer : la plus ancienne saisie (HL19) ; null s'il n'y en a plus. */
export function nextPendingCreation(state: PendingCreations | null): PendingCreation | null {
  const pending = state?.pending ?? [];
  return pending.reduce<PendingCreation | null>((first, p) => (first && first.savedAt <= p.savedAt ? first : p), null);
}

/**
 * Début d'un envoi : sans refus non lu, les envois précédents ne sont plus
 * comptés ; avec, ils restent affichés avec eux jusqu'à « Compris » (HL23).
 */
export function startSending(state: PendingCreations): PendingCreations {
  return state.refused.length > 0 ? state : { ...state, sent: 0 };
}

/** Création reçue par le serveur, ou reconnue comme déjà reçue (HL18). */
export function creationSent(state: PendingCreations, id: string): PendingCreations {
  if (!state.pending.some((p) => p.id === id)) return state;
  return { ...state, pending: state.pending.filter((p) => p.id !== id), sent: state.sent + 1 };
}

/** Création refusée : elle quitte le téléphone, et son avis attend d'être lu (HL20, HL23). */
export function creationRefused(state: PendingCreations, id: string, reason: CreationRefusalReason): PendingCreations {
  const refused = state.pending.find((p) => p.id === id);
  if (!refused) return state;
  const { title, initiative } = refused;
  return {
    ...state,
    pending: state.pending.filter((p) => p.id !== id),
    refused: [...state.refused, { id, title, initiative, reason }],
  };
}

/** « Compris » dans la fenêtre des refus (HL23). */
export function acknowledgeRefusals(state: PendingCreations): PendingCreations {
  return { ...state, refused: [], sent: 0 };
}

/** Créations gardées sur le téléphone, relues ; null si le fichier est illisible ou incomplet. */
export function readPendingCreations(stored: string): PendingCreations | null {
  let state: Partial<PendingCreations> | null;
  try {
    state = JSON.parse(stored) as Partial<PendingCreations> | null;
  } catch {
    return null;
  }
  const complete =
    state != null &&
    typeof state.owner === 'string' &&
    Array.isArray(state.pending) &&
    Array.isArray(state.refused) &&
    typeof state.sent === 'number';
  return complete ? (state as PendingCreations) : null;
}

/**
 * Créations en attente présentées comme des actions dans « Mes actions », à
 * leur place habituelle (HL17) : sans référence (la marque « En attente
 * d'envoi » la remplace), sans échéance, au statut de départ d'une action
 * (`todo`, valeur par défaut en base), avec moi comme responsable et auteur.
 * Leur rôle vaut contributeur : on ne crée une action qu'avec ce rôle au moins.
 * Une création déjà présente dans la copie (envoyée, réponse perdue) n'est pas
 * montrée deux fois.
 *
 * @param me utilisateur connecté, responsable des créations
 */
export function pendingActions(
  state: PendingCreations | null,
  actions: readonly Pick<ActionDto, 'id'>[],
  me: MemberNameDto,
): ActionDto[] {
  const known = new Set(actions.map((a) => a.id));
  return (state?.pending ?? [])
    .filter((p) => !known.has(p.id))
    .map((p) => ({
      id: p.id,
      initiative: { ...p.initiative, archived: false, myRole: 'contributor', agileExtensionEnabled: false },
      reference: '',
      title: p.title,
      description: null,
      taskId: p.taskId,
      techniqueId: null,
      agileTechniqueId: null,
      assignee: { ...me, eligible: true },
      assignedBy: me,
      assignedAt: p.savedAt,
      dueDate: null,
      status: ACTION_STATUSES[0],
      epic: null,
      stakeholders: [],
      needs: [],
      requirements: [],
      createdAt: p.savedAt,
      createdBy: me,
      updatedAt: p.savedAt,
      updatedBy: me,
    }));
}

/** Échec d'un envoi : la réponse de l'API, ou aucune réponse (pas de réseau, session expirée). */
export type SendFailure = { status: number; refusal?: string } | 'noResponse';

/**
 * Suite d'un envoi échoué : un refus, ou la création reste en attente. Une
 * connexion expirée (401), un serveur indisponible ou une erreur interne ne
 * sont pas des refus (HL18).
 */
export function sendFailureOutcome(
  failure: SendFailure,
): { kind: 'refused'; reason: CreationRefusalReason } | { kind: 'keep' } {
  if (failure === 'noResponse') return { kind: 'keep' };
  const { status, refusal } = failure;
  if (status === 404) return { kind: 'refused', reason: 'noAccess' };
  if (status === 403) return { kind: 'refused', reason: refusal === 'initiativeArchived' ? 'archived' : 'noLongerAllowed' };
  if (status === 401 || status === 408 || status === 429 || status >= 500) return { kind: 'keep' };
  return status >= 400 ? { kind: 'refused', reason: 'refused' } : { kind: 'keep' };
}
