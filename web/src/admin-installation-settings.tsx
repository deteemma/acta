// Réglages d'installation (ADR-0029, reglages-installation ticket 02) : un champ
// par réglage, l'origine de sa valeur, le retour à la valeur du fichier, et
// l'historique de l'onglet, le plus récent d'abord (RI6, RI7, RI10). Contrôles de
// @app/shared (installation-settings.ts), les mêmes que l'API (RI13).
import {
  checkRevertToFile,
  checkSettingValue,
  type InstallationSetting,
  type InstallationSettingChangeDto,
  type InstallationSettingDto,
} from '@app/shared';
import { useState } from 'react';
import { api } from './api';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { formatDateTime } from './team-section';
import { useUnsavedForm } from './unsaved-changes';

const LABELS = { assistantUrl: 'installationSetting.assistantUrl' } as const satisfies Record<InstallationSetting, string>;
const HINTS = { assistantUrl: 'installationSetting.assistantUrlHint' } as const satisfies Record<InstallationSetting, string>;

/** Un réglage ; `onChanged` relit l'onglet après un enregistrement ou un retour au fichier. */
export function InstallationSettingForm({
  setting,
  onChanged,
}: {
  setting: InstallationSettingDto;
  onChanged: () => Promise<void>;
}) {
  const { t, locale } = useI18n();
  const [value, setValue] = useState(setting.value);
  const [error, setError] = useState<UiError | null>(null);
  const [done, setDone] = useState<'saved' | 'reverted' | null>(null);
  const unchanged = value.trim() === setting.value;

  const submit = useUnsavedForm({ value }, async () => {
    if (unchanged) return true;
    setDone(null);
    const checked = checkSettingValue(setting.setting, value);
    if ('refusal' in checked) {
      setError({ key: `installationSetting.refusal.${checked.refusal}` });
      return false;
    }
    try {
      await api.setInstallationSetting(setting.setting, checked.value);
      setError(null);
      setDone('saved');
      await onChanged();
      return true;
    } catch (e) {
      setError(toUiError(e));
      return false;
    }
  });

  async function revert() {
    setDone(null);
    const refusal = checkRevertToFile(setting.setting, setting.fileHasValue);
    if (refusal) {
      setError({ key: `installationSetting.refusal.${refusal}` });
      return;
    }
    try {
      await api.revertInstallationSetting(setting.setting);
      setError(null);
      setDone('reverted');
      await onChanged();
    } catch (e) {
      setError(toUiError(e));
    }
  }

  const id = `installation-setting-${setting.setting}`;
  return (
    // noValidate : une adresse mal formée reçoit le message de l'application (RI13).
    <form className="stacked invite" noValidate onSubmit={submit}>
      <label htmlFor={id}>{t(LABELS[setting.setting])}</label>
      <input id={id} type="url" value={value} autoComplete="off" onChange={(e) => setValue(e.target.value)} />
      <small>{t(HINTS[setting.setting])}</small>
      <small className="badge">
        {setting.replaced
          ? t('installationSetting.replaced', { date: formatDateTime(locale, setting.replaced.at), name: setting.replaced.byName })
          : t('installationSetting.fromFile')}
      </small>
      <ErrorMessage error={error} />
      {done && <p className="notice">{t(done === 'saved' ? 'installationSetting.saved' : 'installationSetting.reverted')}</p>}
      <span className="team-controls">
        <button type="submit" disabled={unchanged}>
          {t('installationSetting.save')}
        </button>
        {setting.replaced && (
          <button type="button" onClick={() => void revert()}>
            {t('installationSetting.revert')}
          </button>
        )}
      </span>
    </form>
  );
}

/** Historique des réglages de l'onglet, le plus récent d'abord (RI10). */
export function InstallationSettingHistory({ history }: { history: InstallationSettingChangeDto[] }) {
  const { t, locale } = useI18n();
  const shown = (value: string) => value || t('installationSetting.none');
  return (
    <>
      <h4>{t('installationSetting.historyTitle')}</h4>
      {history.length === 0 ? (
        <p>
          <small>{t('installationSetting.historyEmpty')}</small>
        </p>
      ) : (
        <table className="change-table">
          <thead>
            <tr>
              <th scope="col">{t('installationSetting.history.at')}</th>
              <th scope="col">{t('installationSetting.history.setting')}</th>
              <th scope="col">{t('installationSetting.history.oldValue')}</th>
              <th scope="col">{t('installationSetting.history.newValue')}</th>
              <th scope="col">{t('installationSetting.history.by')}</th>
            </tr>
          </thead>
          <tbody>
            {history.map((change) => (
              <tr key={change.id}>
                <td>{formatDateTime(locale, change.changedAt)}</td>
                <td>{t(LABELS[change.setting])}</td>
                <td>{shown(change.oldValue)}</td>
                <td>
                  {shown(change.newValue)}
                  {change.revertedToFile && <small> {t('installationSetting.history.revertedToFile')}</small>}
                </td>
                <td>{change.changedByName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
