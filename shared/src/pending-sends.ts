// Envois en attente du mobile (spécification hors-ligne HL15 à HL21 ;
// modification hors ligne HL46, HL52 à HL55 ; ADR-0032) : ce que le téléphone
// n'a pas encore fait recevoir au serveur, gardé sur le téléphone et envoyé à
// l'API au retour du réseau, un à la fois, dans l'ordre de saisie. La file
// mêle créations en attente et modifications en attente (HL41 à HL49).
import {
  ACTION_NOT_FOUND_REFUSAL,
  type ActionDto,
  type ActionStatus,
  type CreateActionInput,
  DEFAULT_ACTION_STATUS,
  type UpdateActionInput,
} from './actions.js';
import { actionChanges, type ActionEditDraft } from './action-edit.js';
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

/** Champs que la fiche modifie sur le téléphone (HL36), tels qu'ils partent à l'API. */
export type ModifiedFields = Pick<UpdateActionInput, 'title' | 'status' | 'dueDate' | 'description'>;

/** Action modifiée sans réseau, en attente d'envoi : au plus une par action (HL42). */
export interface PendingUpdate {
  /** Identifiant de l'action modifiée. */
  id: string;
  initiative: PendingInitiative;
  reference: string;
  /** Titre de l'action après modification, rappelé dans la feuille « Synchronisation » et la fenêtre des refus. */
  title: string;
  /** Champs qui diffèrent de la dernière synchronisation, avec leur dernière valeur (HL42). */
  changes: ModifiedFields;
  /** Heure de la première saisie : la modification garde sa place dans la file (HL46). */
  savedAt: string;
}

/** Envoi en attente, avec sa sorte. Son `id` est celui de l'action. */
export type PendingSend = ({ kind: 'creation' } & PendingCreation) | ({ kind: 'update' } & PendingUpdate);

/** Envoi refusé par le serveur : il a quitté le téléphone, il reste son avis (HL20, HL53). */
export type RefusedSend = {
  id: string;
  title: string;
  initiative: PendingInitiative;
} & (
  | { kind: 'creation'; reason: CreationRefusalReason }
  | { kind: 'update'; reference: string; reason: ModificationRefusalReason }
);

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

/** Valeurs d'une création en attente que « Corriger l'action » change (HL50). */
export type CreationCorrection = Pick<PendingCreation, 'id' | 'initiative' | 'title' | 'status' | 'taskId'>;

/**
 * Corrige une création en attente (HL50) : elle garde son identifiant, son
 * heure de saisie et sa place dans la file, et partira avec les nouvelles
 * valeurs. Null si elle n'est plus en attente (partie ou refusée entre-temps) :
 * rien n'est corrigé (décision de la responsable du 07.12.2026).
 */
export function correctPendingCreation(state: PendingSends | null, correction: CreationCorrection): PendingSends | null {
  const kept = pendingCreation(state, correction.id);
  if (!state || !kept) return null;
  const { title, status, taskId } = correction;
  const { id, code, name } = correction.initiative;
  const corrected: PendingSend = { ...kept, initiative: { id, code, name }, title, status, taskId };
  return { ...state, queue: state.queue.map((p) => (p === kept ? corrected : p)) };
}

/** Création en attente de cette action, telle que saisie ; null si elle n'est plus en attente. */
export function pendingCreation(
  state: PendingSends | null,
  actionId: string,
): (PendingSend & { kind: 'creation' }) | null {
  return (
    state?.queue.find((p): p is PendingSend & { kind: 'creation' } => p.kind === 'creation' && p.id === actionId) ??
    null
  );
}

/** Action de la copie, telle que la dernière synchronisation l'a gardée. */
export type CopiedAction = Pick<ActionDto, 'id' | 'reference' | 'title' | 'status' | 'dueDate' | 'description'> & {
  initiative: PendingInitiative;
};

/**
 * Garde la modification d'une action (HL41, HL42) : `draft` est l'état voulu
 * (formulaire rempli avec l'action affichée, modification en attente
 * comprise). La modification en attente devient l'ensemble des champs qui
 * diffèrent de la copie : une saisie suivante s'y fond, et si plus rien ne
 * diffère, elle disparaît. Elle garde la place de sa première saisie (HL46).
 */
export function recordUpdate(
  state: PendingSends | null,
  owner: string,
  copied: CopiedAction,
  draft: ActionEditDraft,
  savedAt: string,
): PendingSends {
  const mine = state?.owner === owner ? state : { owner, queue: [], refused: [], sent: 0 };
  const changes: ModifiedFields = actionChanges(copied, draft);
  const index = mine.queue.findIndex((p) => p.kind === 'update' && p.id === copied.id);
  if (Object.keys(changes).length === 0) {
    return index < 0 ? mine : { ...mine, queue: mine.queue.filter((_, i) => i !== index) };
  }
  const { id, code, name } = copied.initiative;
  const modification: PendingSend = {
    kind: 'update',
    id: copied.id,
    initiative: { id, code, name },
    reference: copied.reference,
    title: draft.title,
    changes,
    savedAt: index < 0 ? savedAt : mine.queue[index]!.savedAt,
  };
  const queue = index < 0 ? [...mine.queue, modification] : mine.queue.map((p, i) => (i === index ? modification : p));
  return { ...mine, queue };
}

/** Corps de l'envoi d'une modification en attente : seulement les champs changés (HL48). */
export function updateRequest(pending: PendingUpdate): ModifiedFields {
  return { ...pending.changes };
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

/**
 * Place dans la file de cet envoi. Une création reçue mais encore gardée
 * (réponse perdue, HL18) et la modification de la même action portent le même
 * identifiant : la sorte les distingue.
 */
const indexOf = (state: PendingSends, send: Pick<PendingSend, 'kind' | 'id'>) =>
  state.queue.findIndex((p) => p.kind === send.kind && p.id === send.id);

/**
 * Envoi reçu par le serveur, ou reconnu comme déjà reçu (HL18). Une
 * modification fondue pendant l'envoi (HL45) garde ce qui n'est pas parti :
 * les champs dont la valeur a changé depuis.
 *
 * @param sent l'envoi tel qu'il est parti
 */
export function markSent(state: PendingSends, sent: PendingSend): PendingSends {
  const index = indexOf(state, sent);
  if (index < 0) return state;
  const current = state.queue[index]!;
  if (current.kind === 'update' && sent.kind === 'update') {
    const rest = Object.fromEntries(
      Object.entries(current.changes).filter(([field, value]) => sent.changes[field as keyof ModifiedFields] !== value),
    ) as ModifiedFields;
    // Le reste partira à son tour : la modification ne compte qu'une fois parmi les envois effectués (HL53).
    if (Object.keys(rest).length > 0) {
      return { ...state, queue: state.queue.map((p, i) => (i === index ? { ...current, changes: rest } : p)) };
    }
  }
  return { ...state, queue: state.queue.filter((_, i) => i !== index), sent: state.sent + 1 };
}

/**
 * Envoi refusé : il quitte le téléphone, et son avis attend d'être lu (HL20,
 * HL47, HL53). Une modification refusée est abandonnée entière.
 *
 * @param reason raison donnée par `sendFailureOutcome`
 */
export function markRefused(state: PendingSends, refused: PendingSend, reason: ModificationRefusalReason): PendingSends {
  const index = indexOf(state, refused);
  if (index < 0) return state;
  const { id, title, initiative } = state.queue[index]!;
  const notice: RefusedSend =
    refused.kind === 'update'
      ? { kind: 'update', id, reference: refused.reference, title, initiative, reason }
      : // « Action supprimée » ne vient que d'une modification.
        { kind: 'creation', id, title, initiative, reason: reason === 'actionDeleted' ? 'refused' : reason };
  return {
    ...state,
    queue: state.queue.filter((_, i) => i !== index),
    refused: [...state.refused, notice],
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
  refused: { id: string; title: string; initiative: PendingInitiative; reason: CreationRefusalReason }[];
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
  const by160 = state as StoredBy160;
  return {
    owner: by160.owner,
    queue: [...by160.pending]
      .sort((a, b) => (a.savedAt < b.savedAt ? -1 : a.savedAt > b.savedAt ? 1 : 0))
      .map((p) => ({ kind: 'creation', ...p, status: DEFAULT_ACTION_STATUS })),
    refused: by160.refused.map((r) => ({ ...r, kind: 'creation' })),
    sent: by160.sent,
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
    .filter((p): p is PendingSend & { kind: 'creation' } => p.kind === 'creation' && !known.has(p.id))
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

/** Marque d'une action dans « Mes actions » et sur sa fiche : « En attente d'envoi » ou « Modifiée, en attente d'envoi ». */
export type PendingMarkKind = PendingSend['kind'];

/**
 * Actions montrées dans « Mes actions » et sur leur fiche (HL17, HL44) : la
 * copie, avec les modifications en attente par-dessus, puis les créations en
 * attente ; et la marque de chacune qui attend un envoi. Filtres et tri
 * s'appliquent ensuite à ces valeurs. Une modification dont l'action a quitté
 * la copie ne se montre pas : elle reste dans la file.
 *
 * @param actions actions de la copie
 * @param me utilisateur connecté, responsable des créations
 */
export function actionsWithPendingSends(
  state: PendingSends | null,
  actions: readonly ActionDto[],
  me: MemberNameDto,
): { actions: ActionDto[]; marks: ReadonlyMap<string, PendingMarkKind> } {
  const marks = new Map<string, PendingMarkKind>();
  const modifications = new Map(
    (state?.queue ?? []).flatMap((p) => (p.kind === 'update' ? [[p.id, p.changes] as const] : [])),
  );
  const shown = actions.map((action) => {
    const changes = modifications.get(action.id);
    if (!changes) return action;
    marks.set(action.id, 'update');
    return { ...action, ...changes };
  });
  const created = pendingActions(state, actions, me);
  for (const action of created) marks.set(action.id, 'creation');
  return { actions: [...shown, ...created], marks };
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

/** Suite de l'échec d'un envoi, selon sa sorte : table des créations (HL20) ou des modifications (HL47). */
export function sendFailureOutcome(
  send: Pick<PendingSend, 'kind'>,
  failure: SendFailure,
): { kind: 'refused'; reason: ModificationRefusalReason } | { kind: 'keep' } {
  return send.kind === 'update' ? modificationFailureOutcome(failure) : creationFailureOutcome(failure);
}
