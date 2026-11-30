// Admission par Demande d'accès (ADR-0026) : règles écrites une seule fois ici,
// appliquées par l'API et reproduites par les politiques RLS (migration 0050).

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

/** Admission de la personne connectée : renvoyée par `GET /admission` (CE6). */
export type AdmissionDto = { status: 'admitted' } | { status: 'pending'; email: string | null };
