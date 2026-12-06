// Envois en attente du mobile (spécification hors-ligne HL15 à HL21 ;
// modification hors ligne HL46, HL52 à HL55 ; ADR-0032) : ce que le téléphone
// n'a pas encore fait recevoir au serveur, gardé sur le téléphone et envoyé à
// l'API au retour du réseau, un à la fois, dans l'ordre de saisie. Pour
// l'instant, la file ne compte que des créations en attente ; les modifications
// en attente s'y ajouteront.
import {
  ACTION_NOT_FOUND_REFUSAL,
  ACTION_STATUSES,
  type ActionDto,
  type ActionStatus,
  type CreateActionInput,
} from './actions.js';
import type { MemberNameDto } from './schemas.js';

/**
 * Raisons du refus d'une création, chacune avec son texte (HL20) :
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

/** Action saisie sans réseau, en attente d'envoi (création rapide : initiative, titre, statut de départ, tâche). */
export interface PendingCreation {
  /** Identifiant de l'action, donné par le téléphone (UUID, HL18). */
  id: string;
  initiative: PendingInitiative;
  title: string;
  /** Statut de départ (HL51) ; « À faire » pour une création gardée par la version 1.6.0. */
  status: ActionStatus;
  taskId: string;
  /** Heure de saisie sur le téléphone. */
  savedAt: string;
}

/** Envoi en attente, avec sa sorte : pour l'instant, une création. Son `id` est celui de l'action. */
export type PendingSend = { kind: 'creation' } & PendingCreation;

/** Envoi refusé par le serveur : il a quitté le téléphone, il reste son avis (HL20, HL53). */
export interface RefusedSend {
  kind: 'creation';
  id: string;
  title: string;
  initiative: PendingInitiative;
  reason: CreationRefusalReason;
}

/** Envois en attente gardés sur le téléphone, et refus pas encore lus. */
export interface PendingSends {
  /** Utilisateur à qui ils appartiennent (`sub` du jeton). */
  owner: string;
  /** File des envois, dans l'ordre de saisie : le premier part d'abord (HL46). */
  queue: PendingSend[];
  /** Refus non lus, affichés jusqu'à « Compris » (HL53). */
  refused: RefusedSend[];
  /** Envois effectués depuis le début de l'envoi où sont survenus les refus non lus (HL53). */
  sent: number;
}

/**
 * Ajoute une création en attente au bout de la file. Si le téléphone garde
 * les envois d'un autre utilisateur (cas que la connexion empêche, HL12), ils
 * ne s'y mêlent pas.
 */
export function addPendingCreation(state: PendingSends | null, owner: string, creation: PendingCreation): PendingSends {
  const mine = state?.owner === owner ? state : { owner, queue: [], refused: [], sent: 0 };
  return { ...mine, queue: [...mine.queue, { kind: 'creation', ...creation }] };
}

/** Prochain envoi : le premier de la file (HL46) ; null s'il n'y en a plus. */
export function nextPendingSend(state: PendingSends | null): PendingSend | null {
  return state?.queue[0] ?? null;
}

/** Nombre d'envois en attente, pour la pastille et les avertissements (HL52, HL54). */
export function pendingSendCount(state: PendingSends | null): number {
  return state?.queue.length ?? 0;
}

/**
 * Début d'un envoi : sans refus non lu, les envois précédents ne sont plus
 * comptés ; avec, ils restent affichés avec eux jusqu'à « Compris » (HL53).
 */
export function startSending(state: PendingSends): PendingSends {
  return state.refused.length > 0 ? state : { ...state, sent: 0 };
}

/** Envoi reçu par le serveur, ou reconnu comme déjà reçu (HL18). */
export function markSent(state: PendingSends, id: string): PendingSends {
  if (!state.queue.some((p) => p.id === id)) return state;
  return { ...state, queue: state.queue.filter((p) => p.id !== id), sent: state.sent + 1 };
}

/** Envoi refusé : il quitte le téléphone, et son avis attend d'être lu (HL20, HL53). */
export function markRefused(state: PendingSends, id: string, reason: CreationRefusalReason): PendingSends {
  const refused = state.queue.find((p) => p.id === id);
  if (!refused) return state;
  const { kind, title, initiative } = refused;
  return {
    ...state,
    queue: state.queue.filter((p) => p.id !== id),
    refused: [...state.refused, { kind, id, title, initiative, reason }],
  };
}

/** « Compris » dans la fenêtre des refus (HL53). */
export function acknowledgeRefusals(state: PendingSends): PendingSends {
  return { ...state, refused: [], sent: 0 };
}

/** Fichier des créations en attente écrit par la version 1.6.0 (HL55), sans statut de départ. */
interface StoredBy160 {
  owner: string;
  pending: Omit<PendingCreation, 'status'>[];
  refused: Omit<RefusedSend, 'kind'>[];
  sent: number;
}

/**
 * Envois gardés sur le téléphone, relus ; null si le fichier est illisible ou
 * incomplet. Le fichier des créations en attente de la version 1.6.0 se relit
 * sans perte (HL55) : elle envoyait la plus ancienne saisie d'abord. Ses
 * créations n'ont pas de statut de départ : elles partent « À faire » (HL51).
 */
export function readPendingSends(stored: string): PendingSends | null {
  let state: Partial<PendingSends & StoredBy160> | null;
  try {
    state = JSON.parse(stored) as Partial<PendingSends & StoredBy160> | null;
  } catch {
    return null;
  }
  if (state == null || typeof state.owner !== 'string' || !Array.isArray(state.refused) || typeof state.sent !== 'number') {
    return null;
  }
  if (Array.isArray(state.queue)) return state as PendingSends;
  if (!Array.isArray(state.pending)) return null;
  return {
    owner: state.owner,
    queue: [...state.pending]
      .sort((a, b) => (a.savedAt < b.savedAt ? -1 : a.savedAt > b.savedAt ? 1 : 0))
      .map((p) => ({ kind: 'creation', ...p, status: ACTION_STATUSES[0] })),
    refused: state.refused.map((r) => ({ ...r, kind: 'creation' })),
    sent: state.sent,
  };
}

/**
 * Créations en attente présentées comme des actions dans « Mes actions », à
 * leur place habituelle (HL17) : sans référence (la marque « En attente
 * d'envoi » la remplace), sans échéance, au statut de départ choisi à la
 * saisie (HL51), avec moi comme responsable et auteur.
 * Leur rôle vaut contributeur : on ne crée une action qu'avec ce rôle au moins.
 * Une création déjà présente dans la copie (envoyée, réponse perdue) n'est pas
 * montrée deux fois.
 *
 * @param me utilisateur connecté, responsable des créations
 */
export function pendingActions(
  state: PendingSends | null,
  actions: readonly Pick<ActionDto, 'id'>[],
  me: MemberNameDto,
): ActionDto[] {
  const known = new Set(actions.map((a) => a.id));
  return (state?.queue ?? [])
    .filter((p) => p.kind === 'creation' && !known.has(p.id))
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
      status: p.status,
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

/**
 * Corps de l'envoi d'une création en attente : l'identifiant donné par le
 * téléphone (HL18) et ce que la création rapide a saisi, statut de départ
 * compris (HL51).
 */
export function creationRequest(
  pending: PendingCreation,
): Required<Pick<CreateActionInput, 'id' | 'title' | 'taskId' | 'status'>> {
  const { id, title, taskId, status } = pending;
  return { id, title, taskId, status };
}

/** Échec d'un envoi : la réponse de l'API, ou aucune réponse (pas de réseau, session expirée). */
export type SendFailure = { status: number; refusal?: string } | 'noResponse';

/**
 * Suite de l'envoi échoué d'une création : un refus, ou elle reste en
 * attente. Une connexion expirée (401), un serveur indisponible ou une erreur
 * interne ne sont pas des refus (HL18).
 */
export function creationFailureOutcome(
  failure: SendFailure,
): { kind: 'refused'; reason: CreationRefusalReason } | { kind: 'keep' } {
  if (failure === 'noResponse') return { kind: 'keep' };
  const { status, refusal } = failure;
  if (status === 404) return { kind: 'refused', reason: 'noAccess' };
  if (status === 403) return { kind: 'refused', reason: refusal === 'initiativeArchived' ? 'archived' : 'noLongerAllowed' };
  if (status === 401 || status === 408 || status === 429 || status >= 500) return { kind: 'keep' };
  return status >= 400 ? { kind: 'refused', reason: 'refused' } : { kind: 'keep' };
}

/**
 * Raisons du refus d'une modification, chacune avec son texte (HL47) :
 * - `noAccess` : initiative introuvable, accès retiré ou initiative supprimée (404 sans code) ;
 * - `actionDeleted` : action introuvable dans une initiative dont je suis membre (404 avec le code `actionNotFound`) ;
 * - `noLongerAllowed` : rôle passé à lecteur (403) ;
 * - `archived` : initiative archivée (403 avec le code `initiativeArchived`) ;
 * - `refused` : tout autre refus (par exemple un statut désactivé entre-temps).
 */
export const MODIFICATION_REFUSAL_REASONS = [...CREATION_REFUSAL_REASONS, 'actionDeleted'] as const;
export type ModificationRefusalReason = (typeof MODIFICATION_REFUSAL_REASONS)[number];

/**
 * Suite de l'envoi échoué d'une modification : un refus, ou elle reste en
 * attente. Comme pour une création, une connexion expirée, un serveur
 * indisponible ou une erreur interne ne sont pas des refus (HL47).
 */
export function modificationFailureOutcome(
  failure: SendFailure,
): { kind: 'refused'; reason: ModificationRefusalReason } | { kind: 'keep' } {
  if (failure !== 'noResponse' && failure.status === 404 && failure.refusal === ACTION_NOT_FOUND_REFUSAL) {
    return { kind: 'refused', reason: 'actionDeleted' };
  }
  return creationFailureOutcome(failure);
}
