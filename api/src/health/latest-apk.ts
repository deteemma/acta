import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { APK_VERSION_FILE, parseApkVersion } from '@app/shared';

/**
 * Numéro du dernier APK publié (ADR-0031, décision 4), lu à chaque demande :
 * un nouvel APK déposé se voit sans redémarrer l'API. Null sans dossier ou sans
 * fichier : aucun APK publié (HL33).
 */
export async function readLatestApkVersion(apkDir: string | undefined): Promise<string | null> {
  if (!apkDir) return null;
  try {
    return parseApkVersion(await readFile(join(apkDir, APK_VERSION_FILE), 'utf8'));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw error;
  }
}
