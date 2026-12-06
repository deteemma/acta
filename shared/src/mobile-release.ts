/** Adresse publique fixe du dernier APK publié, sur le serveur ACTA (HL30). */
export const LATEST_APK_PATH = '/mobile/acta.apk';

/**
 * Numéro du dernier APK publié (ADR-0031, décision 4), lu dans le fichier
 * déposé à côté de l'APK : celui d'une version de `deployer.sh`, sans le
 * « v » (ADR-0031, décision 1). Null si le fichier ne porte pas un tel numéro :
 * le mobile ne compare alors rien, comme sans APK publié (HL33).
 */
export function parseApkVersion(content: string): string | null {
  const version = content.trim();
  return /^\d+\.\d+\.\d+$/.test(version) ? version : null;
}

/**
 * Numéro de la nouvelle version à annoncer sur le mobile (HL33, ADR-0031,
 * décisions 5 et 6), ou null. Seulement avec du réseau, hors « version local »,
 * et si le dernier APK publié a un numéro plus élevé que celui de l'application.
 *
 * @param installed numéro gravé dans l'application, ou « local »
 * @param latest numéro du dernier APK publié, lu au serveur ; null si aucun,
 *   undefined pour un serveur antérieur au champ `latestApkVersion` (avant 1.6.0)
 * @param online réseau présent ; null tant qu'il n'est pas connu
 */
export function newMobileVersion({
  installed,
  latest,
  online,
}: {
  installed: string;
  latest: string | null | undefined;
  online: boolean | null;
}): string | null {
  if (online !== true || typeof latest !== 'string') return null;
  const mine = versionParts(installed);
  const published = versionParts(latest);
  if (!mine || !published) return null;
  const differs = published.findIndex((part, i) => part !== mine[i]);
  return differs >= 0 && published[differs]! > mine[differs]! ? latest : null;
}

/** [majeur, mineur, correctif] d'un numéro X.Y.Z ; null pour « local » ou un numéro illisible. */
function versionParts(version: string): number[] | null {
  const parsed = parseApkVersion(version);
  return parsed === null ? null : parsed.split('.').map(Number);
}
