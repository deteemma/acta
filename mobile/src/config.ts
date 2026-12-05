import type { PublicConfigDto } from '@app/shared';
import { File, Paths } from 'expo-file-system';
import { ApiError } from './api-error';

export const API_URL = (process.env.EXPO_PUBLIC_API_URL ?? 'https://acta.localhost').replace(/\/$/, '');

/** Dernière configuration lue, pour rouvrir l'application sans réseau (HL8). */
const KEPT = 'public-config.json';

/**
 * Configuration publique de l'installation ; sans réponse du serveur, la
 * dernière lue sur ce téléphone. Rejette si aucune n'a encore été lue.
 */
export async function fetchPublicConfig(): Promise<PublicConfigDto> {
  try {
    const response = await fetch(`${API_URL}/api/config`);
    if (!response.ok) throw new ApiError(response.status, await response.text());
    const config = (await response.json()) as PublicConfigDto;
    await keepConfig(config);
    return config;
  } catch (e) {
    const kept = await readKeptConfig();
    if (kept) return kept;
    throw e;
  }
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

async function readKeptConfig(): Promise<PublicConfigDto | null> {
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
