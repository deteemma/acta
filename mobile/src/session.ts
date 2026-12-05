// Connexion en cours, partagée par l'API et les écrans : la connexion gardée
// sur le téléphone (HL8) et le jeton d'accès, renouvelé par le jeton hors ligne
// quand il a expiré (5 min, ticket 09 du hors-ligne mobile).
import type { AdmissionDto, KeptSession } from '@app/shared';
import { refreshAsync, TokenError, type TokenResponse } from 'expo-auth-session';
import { eraseKeptSession, loadKeptSession, storeKeptSession } from './kept-session-store';

/** Marge avant l'expiration du jeton d'accès : en deçà, il est renouvelé avant l'appel. */
const MARGIN_MS = 30_000;

/** État partagé, remplacé en entier à chaque changement (instantané de useSyncExternalStore). */
interface SessionSnapshot {
  /** Connexion gardée ; undefined tant qu'elle n'est pas relue sur le téléphone. */
  kept: KeptSession | null | undefined;
  /**
   * Le jeton gardé a été mis à l'épreuve pendant cette ouverture : renouvelé,
   * refusé, ou impossible à renouveler faute de réseau. Avant, la copie n'est
   * pas montrée, pour qu'une session expirée ne la laisse pas apparaître (HL10).
   */
  checked: boolean;
}

let clientId = '';
let snapshot: SessionSnapshot = { kept: undefined, checked: false };
let access: { token: string; expiresAt: number } | null = null;
let renewing: Promise<string> | null = null;
const listeners = new Set<() => void>();

function set(change: Partial<SessionSnapshot>) {
  snapshot = { ...snapshot, ...change };
  for (const listener of listeners) listener();
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export const getSession = () => snapshot;

/** Fin de validité d'un jeton d'accès reçu de Keycloak. */
export const accessExpiresAt = (token: Pick<TokenResponse, 'expiresIn'>) =>
  Date.now() + (token.expiresIn ?? 300) * 1000;

/** Relit la connexion gardée, une fois à l'ouverture de l'application. */
export async function loadSession(mobileClientId: string): Promise<void> {
  clientId = mobileClientId;
  if (snapshot.kept !== undefined) return;
  set({ kept: await loadKeptSession() });
}

/** Sans réseau, le jeton gardé ne peut pas être éprouvé : la copie s'ouvre directement (HL8, HL14). */
export function markChecked(): void {
  if (!snapshot.checked) set({ checked: true });
}

/** Connexion réussie : elle est gardée sur le téléphone (HL8). */
export async function startSession(next: KeptSession, token: TokenResponse): Promise<void> {
  await storeKeptSession(next);
  access = { token: token.accessToken, expiresAt: accessExpiresAt(token) };
  set({ kept: next, checked: true });
}

/** Déconnexion volontaire : la connexion gardée est effacée (HL11). */
export async function endSession(): Promise<void> {
  access = null;
  set({ kept: null });
  await eraseKeptSession();
}

/** Remplace la connexion gardée, si c'est toujours celle de cet utilisateur avec ce jeton. */
async function updateKept(from: KeptSession, change: Partial<KeptSession>): Promise<boolean> {
  const kept = snapshot.kept;
  if (!kept || kept.owner !== from.owner || kept.refreshToken !== from.refreshToken) return false;
  const next = { ...kept, ...change };
  set({ kept: next });
  await storeKeptSession(next);
  return true;
}

/** Garde la dernière admission lue pour cet utilisateur, pour rouvrir sans réseau. */
export async function keepAdmission(owner: string, admission: AdmissionDto): Promise<void> {
  const kept = snapshot.kept;
  if (!kept?.refreshToken || kept.owner !== owner) return;
  if (JSON.stringify(kept.admission) === JSON.stringify(admission)) return;
  await updateKept(kept, { admission });
}

/** Erreur d'un appel fait sans session valable (session expirée, HL10). */
export class SessionExpiredError extends Error {
  constructor() {
    super('session expirée');
  }
}

/**
 * Jeton d'accès valable, renouvelé s'il a expiré. Sans réseau, le
 * renouvellement échoue comme l'appel l'aurait fait ; s'il est refusé, la
 * session est expirée (HL10).
 */
export async function getAccessToken(): Promise<string> {
  if (access && access.expiresAt - MARGIN_MS > Date.now()) return access.token;
  return renewAccessToken();
}

/**
 * Renouvelle le jeton d'accès par le jeton hors ligne. Keycloak refuse
 * (`invalid_grant`) quand la session a expiré ou que le compte est désactivé :
 * le contenu est alors caché mais gardé, avec son propriétaire (HL10, HL13).
 */
export function renewAccessToken(): Promise<string> {
  renewing ??= renew().finally(() => {
    renewing = null;
    markChecked();
  });
  return renewing;
}

async function renew(): Promise<string> {
  const current = snapshot.kept;
  if (!current?.refreshToken) throw new SessionExpiredError();
  const sameSession = () =>
    snapshot.kept?.owner === current.owner && snapshot.kept.refreshToken === current.refreshToken;
  try {
    const token = await refreshAsync(
      { clientId, refreshToken: current.refreshToken },
      { tokenEndpoint: current.tokenEndpoint },
    );
    // Déconnexion ou autre connexion pendant le renouvellement : sa réponse ne sert plus.
    if (!sameSession()) throw new SessionExpiredError();
    access = { token: token.accessToken, expiresAt: accessExpiresAt(token) };
    if (token.refreshToken && token.refreshToken !== current.refreshToken) {
      await updateKept(current, { refreshToken: token.refreshToken });
    }
    return access.token;
  } catch (e) {
    if (e instanceof TokenError && e.code === 'invalid_grant' && sameSession()) {
      access = null;
      await updateKept(current, { refreshToken: null }).catch(() => undefined);
      throw new SessionExpiredError();
    }
    throw e;
  }
}

/** Utilisateur d'un jeton (`sub`), lu sans réseau ; null si le jeton est illisible. */
export function tokenSubject(token: string): string | null {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const { sub } = JSON.parse(atob(payload.padEnd(Math.ceil(payload.length / 4) * 4, '='))) as { sub?: unknown };
    return typeof sub === 'string' ? sub : null;
  } catch {
    return null;
  }
}
