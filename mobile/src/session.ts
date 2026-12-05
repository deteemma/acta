// Connexion en cours, partagée par l'API et les écrans : la connexion gardée
// sur le téléphone (HL8) et le jeton d'accès, renouvelé par le jeton hors ligne
// quand il a expiré (5 min, ticket 09 du hors-ligne mobile).
import type { AdmissionDto, KeptSession } from '@app/shared';
import { refreshAsync, TokenError } from 'expo-auth-session';
import { eraseKeptSession, loadKeptSession, storeKeptSession } from './kept-session-store';

/** Marge avant l'expiration du jeton d'accès : en deçà, il est renouvelé avant l'appel. */
const MARGIN_MS = 30_000;

let clientId = '';
/** undefined : pas encore relue sur le téléphone. */
let kept: KeptSession | null | undefined;
let access: { token: string; expiresAt: number } | null = null;
let renewing: Promise<string> | null = null;
const listeners = new Set<() => void>();

function emit() {
  for (const listener of listeners) listener();
}

export function subscribeSession(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** Connexion gardée ; undefined tant qu'elle n'est pas relue. */
export const getKeptSession = () => kept;

/** Relit la connexion gardée, une fois à l'ouverture de l'application. */
export async function loadSession(mobileClientId: string): Promise<void> {
  clientId = mobileClientId;
  if (kept !== undefined) return;
  kept = await loadKeptSession();
  emit();
}

/** Connexion réussie : elle est gardée sur le téléphone (HL8). */
export async function startSession(next: KeptSession, accessToken: string, expiresAt: number): Promise<void> {
  await storeKeptSession(next);
  kept = next;
  access = { token: accessToken, expiresAt };
  emit();
}

/** Déconnexion volontaire : la connexion gardée est effacée (HL11). */
export async function endSession(): Promise<void> {
  access = null;
  kept = null;
  emit();
  await eraseKeptSession();
}

/** Garde la dernière admission lue pour cet utilisateur, pour rouvrir sans réseau. */
export async function keepAdmission(owner: string, admission: AdmissionDto): Promise<void> {
  if (!kept?.refreshToken || kept.owner !== owner) return;
  if (JSON.stringify(kept.admission) === JSON.stringify(admission)) return;
  kept = { ...kept, admission };
  emit();
  await storeKeptSession(kept);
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
  });
  return renewing;
}

async function renew(): Promise<string> {
  const current = kept;
  if (!current?.refreshToken) throw new SessionExpiredError();
  try {
    const token = await refreshAsync(
      { clientId, refreshToken: current.refreshToken },
      { tokenEndpoint: current.tokenEndpoint },
    );
    // Déconnexion ou autre connexion pendant le renouvellement : sa réponse ne sert plus.
    if (kept !== current) throw new SessionExpiredError();
    access = { token: token.accessToken, expiresAt: Date.now() + (token.expiresIn ?? 300) * 1000 };
    if (token.refreshToken && token.refreshToken !== current.refreshToken) {
      kept = { ...current, refreshToken: token.refreshToken };
      await storeKeptSession(kept);
    }
    return access.token;
  } catch (e) {
    if (e instanceof TokenError && e.code === 'invalid_grant' && kept === current) {
      access = null;
      kept = { ...current, refreshToken: null };
      emit();
      await storeKeptSession(kept).catch(() => undefined);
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
