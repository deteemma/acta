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
