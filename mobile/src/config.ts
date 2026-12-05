import { LATEST_APK_PATH, type PublicConfigDto } from '@app/shared';
import { File, Paths } from 'expo-file-system';
import { ApiError } from './api-error';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://acta.localhost').replace(/\/$/, '');

/**
 * Numéro affiché dans la feuille « Synchronisation » et sur l'écran de connexion
 * (HL33, ADR-0031) : gravé dans l'APK à sa construction
 * (`scripts/construire-apk.sh`) ; « local » dans l'application de développement
 * « ACTA dev », construite sans lui.
 */
export const APP_VERSION = process.env.EXPO_PUBLIC_APP_VERSION || 'local';

/** Adresse publique fixe du dernier APK publié (HL30). */
export const APK_URL = `${API_URL}${LATEST_APK_PATH}`;

/** Dernière configuration lue, pour rouvrir l'application sans réseau (HL8). */
const KEPT = 'public-config.json';

/** Configuration publique de l'installation, lue au serveur et gardée sur le téléphone. */
export async function fetchPublicConfig(): Promise<PublicConfigDto> {
  const response = await fetch(`${API_URL}/api/config`);
  if (!response.ok) throw new ApiError(response.status, await response.text());
  const config = (await response.json()) as PublicConfigDto;
  await keepConfig(config);
  return config;
}

async function keepConfig(config: PublicConfigDto) {
  try {
    const file = new File(Paths.document, KEPT);
    file.create({ overwrite: true });
    await file.write(JSON.stringify(config));
  } catch {
    // Sans copie de la configuration, la prochaine ouverture sans réseau demandera le réseau.
  }
}

/** Dernière configuration gardée sur le téléphone ; null si aucune, ou illisible. */
export async function readKeptConfig(): Promise<PublicConfigDto | null> {
  try {
    const file = new File(Paths.document, KEPT);
    if (!file.exists) return null;
    const config = JSON.parse(await file.text()) as Partial<PublicConfigDto> | null;
    return typeof config?.oidcIssuerUrl === 'string' && typeof config.mobileClientId === 'string'
      ? (config as PublicConfigDto)
      : null;
  } catch {
    return null;
  }
}
