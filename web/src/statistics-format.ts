// Écriture des chiffres de l'onglet « Assistant » de l'administration.
import { useI18n } from './i18n';

/** Nombre écrit selon la langue d'ACTA. */
export const formatNumber = (locale: string, value: number) => new Intl.NumberFormat(locale).format(value);

/** Durée lisible : « 1 h 05 min », « 3 min 12 s », « 45 s » ; « — » sans rien de mesuré. */
export function useDuration() {
  const { t } = useI18n();
  return (seconds: number | null): string => {
    if (seconds === null) return t('admin.assistant.noMeasure');
    if (seconds >= 3600) {
      const h = Math.floor(seconds / 3600);
      return t('admin.assistant.duration.hours', { h, m: String(Math.floor((seconds % 3600) / 60)).padStart(2, '0') });
    }
    if (seconds >= 60) {
      return t('admin.assistant.duration.minutes', { m: Math.floor(seconds / 60), s: String(seconds % 60).padStart(2, '0') });
    }
    return t('admin.assistant.duration.seconds', { s: seconds });
  };
}
