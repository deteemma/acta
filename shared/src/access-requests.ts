// Admission par Demande d'accès (ADR-0026) : règles écrites une seule fois ici,
// appliquées par l'API et reproduites par les politiques RLS et les fonctions
// admin_* (migrations 0050 et 0051).
import type { AccountState, AdminRefusal } from './admin.js';

/** Fournisseurs de connexion (alias des fournisseurs d'identité du realm Keycloak). */
export const IDENTITY_PROVIDERS = ['google', 'microsoft'] as const;
export type IdentityProvider = (typeof IDENTITY_PROVIDERS)[number];

export const isIdentityProvider = (value: unknown): value is IdentityProvider =>
  IDENTITY_PROVIDERS.some((p) => p === value);

/**
 * Suite de la première requête d'un compte qu'ACTA ne connaît pas encore (ni
 * Utilisateur, ni Demande d'accès), d'après les fournisseurs liés à son compte :
 * - arrivé par Google ou Microsoft : une Demande d'accès en attente, et non un
 *   Utilisateur (CE5) ;
 * - sinon (compte créé par l'administrateur, compte de test) : un Utilisateur,
 *   à sa première connexion, comme avant (CE19).
 * Un fournisseur inconnu d'ACTA compte comme un fournisseur : jamais d'Utilisateur
 * sans décision d'un administrateur.
 */
export type Arrival = { kind: 'user' } | { kind: 'accessRequest'; provider: string };

export function arrivalOf(linkedProviders: readonly string[]): Arrival {
  const [provider] = linkedProviders;
  return provider === undefined ? { kind: 'user' } : { kind: 'accessRequest', provider };
}

export const ACCESS_REQUEST_STATUSES = ['pending', 'refused'] as const;
export type AccessRequestStatus = (typeof ACCESS_REQUEST_STATUSES)[number];

/**
 * Admission de la personne connectée : renvoyée par `GET /admission`. En
 * attente (CE6) ou refusée (CE15), elle ne voit que sa page.
 */
export type AdmissionDto = { status: 'admitted' } | { status: AccessRequestStatus; email: string | null };

/** Demande d'accès, vue par l'administrateur (CE10). */
export interface AccessRequestDto {
  accountId: string;
  email: string | null;
  /** Prénom et nom transmis par le fournisseur. */
  displayName: string | null;
  provider: string;
  status: AccessRequestStatus;
  createdAt: string;
  /** Refus : son auteur et sa date ; null en attente. */
  decidedByName: string | null;
  decidedAt: string | null;
}

/** En attente (les plus anciennes d'abord), et refusées à part (les plus récentes d'abord). */
export interface AccessRequestListDto {
  pending: AccessRequestDto[];
  refused: AccessRequestDto[];
}

export const ACCESS_REQUEST_DECISIONS = ['accept', 'refuse', 'delete'] as const;
export type AccessRequestDecision = (typeof ACCESS_REQUEST_DECISIONS)[number];

/** Décisions proposées pour une demande, selon son état (CE14 à CE16). */
export function decisionsFor(status: AccessRequestStatus): AccessRequestDecision[] {
  return status === 'pending' ? ['accept', 'refuse'] : ['accept', 'delete'];
}

/**
 * Vérifie une décision de `actorId` sur une demande d'état `status`, d'après
 * l'état actuel des comptes ; null si elle est permise. L'auteur doit être
 * encore administrateur actif (CE13) : son jeton peut dater d'avant le retrait
 * de son rôle. Une demande refusée ne se refuse plus ; une demande en attente
 * ne se supprime pas (il faut d'abord la refuser).
 */
export function checkAccessRequestDecision(
  accounts: readonly AccountState[],
  actorId: string,
  status: AccessRequestStatus,
  decision: AccessRequestDecision,
): AdminRefusal | null {
  const actor = accounts.find((a) => a.id === actorId);
  if (!actor?.enabled || !actor.isAdmin) return 'forbidden';
  if (decisionsFor(status).includes(decision)) return null;
  return decision === 'refuse' ? 'requestNotPending' : 'requestNotRefused';
}

/** Les demandes en attente d'abord par date d'arrivée ; les refusées, les plus récentes d'abord. */
export function sortAccessRequests(requests: readonly AccessRequestDto[]): AccessRequestListDto {
  const byArrival = (a: AccessRequestDto, b: AccessRequestDto) =>
    a.createdAt.localeCompare(b.createdAt) || a.accountId.localeCompare(b.accountId);
  return {
    pending: requests.filter((r) => r.status === 'pending').sort(byArrival),
    refused: requests
      .filter((r) => r.status === 'refused')
      .sort((a, b) => (b.decidedAt ?? '').localeCompare(a.decidedAt ?? '') || byArrival(a, b)),
  };
}
