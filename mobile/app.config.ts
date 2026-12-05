// Deux applications Android distinctes (décision de la responsable, 04.12.2026,
// ticket 19 du hors-ligne mobile) :
// - l'application de développement, par défaut : « ACTA dev »,
//   fr.socle_eagtasq.acta_mobile.dev ; elle charge le code du PC et affiche
//   « version local » ;
// - l'APK des BA (HL32), construit avec APP_VARIANT=production par
//   scripts/construire-apk.sh : « ACTA », fr.socle_eagtasq.acta_mobile.
// Les deux cohabitent sur un téléphone et répondent au même schéma acta://.
import type { ConfigContext, ExpoConfig } from 'expo/config';

const PACKAGE = 'fr.socle_eagtasq.acta_mobile';

export default ({ config }: ConfigContext): ExpoConfig => {
  const production = process.env.APP_VARIANT === 'production';
  const release = production ? releaseVersion() : null;
  return {
    ...config,
    name: production ? 'ACTA' : 'ACTA dev',
    slug: config.slug ?? 'acta',
    ...(release && { version: release.name }),
    android: {
      ...config.android,
      package: production ? PACKAGE : `${PACKAGE}.dev`,
      ...(release && { versionCode: release.code }),
    },
  };
};

/**
 * Numéro gravé dans l'APK (ADR-0031, décision 1) : celui de la version
 * `deployer.sh`, sans le « v », passé dans EXPO_PUBLIC_APP_VERSION ; l'APK
 * vise le serveur de production (HL29), passé dans EXPO_PUBLIC_API_URL.
 * Android exige un code de version entier, croissant d'un APK à l'autre :
 * X.Y.Z donne X×10000 + Y×100 + Z (Y et Z restent sous 100).
 */
function releaseVersion(): { name: string; code: number } {
  const name = process.env.EXPO_PUBLIC_APP_VERSION ?? '';
  const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(name);
  if (!match) throw new Error(`APK : EXPO_PUBLIC_APP_VERSION doit valoir X.Y.Z (reçu « ${name} »).`);
  const [major, minor, patch] = match.slice(1).map(Number) as [number, number, number];
  if (minor >= 100 || patch >= 100) throw new Error(`APK : numéro ${name} hors des limites du code de version.`);
  if (!process.env.EXPO_PUBLIC_API_URL?.startsWith('https://')) {
    throw new Error('APK : EXPO_PUBLIC_API_URL doit donner l’adresse https du serveur de production.');
  }
  return { name, code: major * 10000 + minor * 100 + patch };
}
