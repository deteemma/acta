// Copie locale enregistrée sur le téléphone (ADR-0030) : un fichier JSON dans
// le dossier de documents de l'application, par expo-file-system (inclus dans
// Expo Go, décision 6). Règles de la copie dans @app/shared (offline-copy.ts).
import { type OfflineCopy, readOfflineCopy } from '@app/shared';
import { File, Paths } from 'expo-file-system';

const COPY = 'offline-copy.json';
/** Écrite à côté, puis mise à la place de la copie : une écriture interrompue laisse l'ancienne intacte. */
const NEXT = 'offline-copy.next.json';

/** Copie de cet utilisateur ; null s'il n'y en a pas, ou si elle est illisible. */
export async function loadStoredCopy(owner: string): Promise<OfflineCopy | null> {
  const file = new File(Paths.document, COPY);
  if (!file.exists) return null;
  try {
    return readOfflineCopy(await file.text(), owner);
  } catch {
    return null;
  }
}

/** Remplace la copie en entier (HL4). */
export async function storeCopy(copy: OfflineCopy): Promise<void> {
  const next = new File(Paths.document, NEXT);
  next.create({ overwrite: true });
  await next.write(JSON.stringify(copy));
  next.move(new File(Paths.document, COPY), { overwrite: true });
}

/** Efface toute la copie (déconnexion, HL11). */
export function eraseStoredCopy(): void {
  for (const name of [COPY, NEXT]) {
    const file = new File(Paths.document, name);
    if (file.exists) file.delete();
  }
}
