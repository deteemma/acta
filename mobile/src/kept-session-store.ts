// Connexion gardée sur le téléphone (HL8) : le jeton hors ligne de Keycloak et
// le propriétaire du contenu, dans expo-secure-store (Keystore d'Android).
// Règles de lecture dans @app/shared (offline-session.ts).
import { type KeptSession, readKeptSession } from '@app/shared';
import * as SecureStore from 'expo-secure-store';

const KEY = 'acta.session';

/** Connexion gardée ; null si rien n'est gardé, ou si elle est illisible. */
export async function loadKeptSession(): Promise<KeptSession | null> {
  try {
    return readKeptSession(await SecureStore.getItemAsync(KEY));
  } catch {
    return null;
  }
}

export function storeKeptSession(kept: KeptSession): Promise<void> {
  return SecureStore.setItemAsync(KEY, JSON.stringify(kept));
}

/** Efface la connexion gardée (déconnexion volontaire, HL11). */
export function eraseKeptSession(): Promise<void> {
  return SecureStore.deleteItemAsync(KEY);
}
