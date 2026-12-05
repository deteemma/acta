// Connexion gardée sur le mobile (spécification hors-ligne HL8 à HL14, HL26 à
// HL28) : ce que devient le contenu du téléphone quand quelqu'un se connecte.
import type { AdmissionDto } from './access-requests.js';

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
  return valid ? { ...(kept as KeptSession), admission: kept!.admission ?? null } : null;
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
): KeptSession {
  return { owner, refreshToken, tokenEndpoint, admission: previous?.owner === owner ? previous.admission : null };
}
