/**
 * Dernier APK publié (ADR-0031, décision 4) : son numéro est déposé dans un
 * fichier à côté de l'APK, hors de l'image.
 */

/** Nom du fichier qui porte le numéro, à côté de `acta.apk`. */
export const APK_VERSION_FILE = 'version.txt';

/**
 * Numéro lu dans ce fichier : celui d'une version de `deployer.sh`, sans le
 * « v » (ADR-0031, décision 1). Null si le fichier ne porte pas un tel numéro :
 * le mobile ne compare alors rien, comme sans APK publié (HL33).
 */
export function parseApkVersion(content: string): string | null {
  const version = content.trim();
  return /^\d+\.\d+\.\d+$/.test(version) ? version : null;
}
