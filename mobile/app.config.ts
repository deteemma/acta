// Deux applications Android distinctes (décision de la responsable, 04.12.2026,
// ticket 19 du hors-ligne mobile) :
// - l'application de développement, par défaut : « ACTA dev »,
//   fr.socle_eagtasq.acta_mobile.dev ; elle charge le code du PC ;
// - l'APK des BA (HL32), construit avec APP_VARIANT=production :
//   « ACTA », fr.socle_eagtasq.acta_mobile.
// Les deux cohabitent sur un téléphone et répondent au même schéma acta://.
import type { ConfigContext, ExpoConfig } from 'expo/config';

const PACKAGE = 'fr.socle_eagtasq.acta_mobile';

export default ({ config }: ConfigContext): ExpoConfig => {
  const production = process.env.APP_VARIANT === 'production';
  return {
    ...config,
    name: production ? 'ACTA' : 'ACTA dev',
    slug: config.slug ?? 'acta',
    android: {
      ...config.android,
      package: production ? PACKAGE : `${PACKAGE}.dev`,
    },
  };
};
