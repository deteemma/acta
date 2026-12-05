// Réseau du téléphone, par expo-network (inclus dans Expo Go, ADR-0030
// décision 6) : sert à choisir entre l'API et la copie locale.
import { useNetworkState } from 'expo-network';

/**
 * true : réseau présent ; false : absent ; null : pas encore connu (premier
 * instant après l'ouverture).
 */
export function useOnline(): boolean | null {
  const { isConnected, isInternetReachable } = useNetworkState();
  if (isConnected === undefined) return null;
  return isConnected && isInternetReachable !== false;
}
