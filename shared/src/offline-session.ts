// Connexion gardée sur le mobile (spécification hors-ligne HL8 à HL14, HL26 à
// HL28) : ce que devient le contenu du téléphone quand quelqu'un se connecte.
import type { AdmissionDto } from './access-requests.js';
import type { MemberNameDto } from './schemas.js';

/** Connexion gardée sur le téléphone (HL8), d'une relance à l'autre. */
export interface KeptSession {
  /** Utilisateur (`sub`) à qui appartient le contenu du téléphone, même caché (HL10). */
  owner: string;
  /** Jeton hors ligne de Keycloak ; null quand son renouvellement a été refusé (HL10). */
  refreshToken: string | null;
  /** Adresse de renouvellement, gardée pour renouveler sans relire la configuration de Keycloak. */
  tokenEndpoint: string;
  /** Dernière admission lue (ADR-0026), pour rouvrir sans réseau ; null si pas encore lue. */
  admission: AdmissionDto | null;
  /**
   * Nom de l'utilisateur, lu dans son jeton : responsable des créations en
   * attente (HL17) ; null s'il n'est pas encore connu (connexion gardée avant).
   */
  member: MemberNameDto | null;
}

/**
 * Nom d'un utilisateur d'après les informations de son jeton : nom, à défaut
 * identifiant de connexion, et courriel. Lu ainsi par l'API (oidc-verifier.service.ts)
 * et par le mobile, qui le garde (HL17) ; null sans `sub`.
 */
export function memberFromClaims(claims: {
  sub?: unknown;
  email?: unknown;
  name?: unknown;
  preferred_username?: unknown;
}): MemberNameDto | null {
  if (typeof claims.sub !== 'string') return null;
  const text = (value: unknown) => (typeof value === 'string' ? value : null);
  return {
    userId: claims.sub,
    email: text(claims.email),
    displayName: text(claims.name) ?? text(claims.preferred_username),
  };
}

/** Connexion gardée, relue ; null si rien n'est gardé ou si elle est illisible. */
export function readKeptSession(stored: string | null): KeptSession | null {
  if (stored == null) return null;
  let kept: Partial<KeptSession> | null;
  try {
    kept = JSON.parse(stored) as Partial<KeptSession> | null;
  } catch {
    return null;
  }
  const valid =
    kept != null &&
    typeof kept.owner === 'string' &&
    (kept.refreshToken === null || typeof kept.refreshToken === 'string') &&
    typeof kept.tokenEndpoint === 'string';
  return valid ? { ...(kept as KeptSession), admission: kept!.admission ?? null, member: kept!.member ?? null } : null;
}

/**
 * - `signedIn` : jeton gardé ; l'application s'ouvre sur la copie, avec ou sans réseau (HL8) ;
 * - `expired` : renouvellement refusé ; écran « Votre session a expiré », contenu caché mais gardé (HL10, HL28) ;
 * - `signedOut` : rien de gardé.
 */
export function keptSessionState(kept: KeptSession | null): 'signedIn' | 'expired' | 'signedOut' {
  if (!kept) return 'signedOut';
  return kept.refreshToken ? 'signedIn' : 'expired';
}

/**
 * Suite d'une connexion réussie :
 * - `keep` : même utilisateur (même `sub`) ; sa copie et ses créations en
 *   attente restent (HL10) ;
 * - `erase` : un autre utilisateur, ou un précédent inconnu (téléphone vide,
 *   connexion gardée illisible) ; le contenu du précédent est effacé avant
 *   tout chargement (HL12) ;
 * - `confirmErase` : idem, mais des créations en attente du précédent seraient
 *   perdues ; un avertissement demande d'abord confirmation (HL26).
 *
 * @param previousOwner utilisateur dont le téléphone garde le contenu, null si aucun
 * @param pendingCount créations en attente de cet utilisateur
 */
export function signInOutcome(
  previousOwner: string | null,
  sub: string,
  pendingCount: number,
): 'keep' | 'erase' | 'confirmErase' {
  if (previousOwner === sub) return 'keep';
  return pendingCount > 0 ? 'confirmErase' : 'erase';
}

/**
 * Connexion à garder après une connexion réussie. Pour le même utilisateur,
 * sa dernière admission reste valable jusqu'à sa relecture ; pour un autre,
 * elle reste à lire.
 */
export function keptSessionAfterSignIn(
  previous: KeptSession | null,
  owner: string,
  refreshToken: string,
  tokenEndpoint: string,
  member: MemberNameDto | null,
): KeptSession {
  return { owner, refreshToken, tokenEndpoint, admission: previous?.owner === owner ? previous.admission : null, member };
}
