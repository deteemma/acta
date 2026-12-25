// Réglages d'installation (ADR-0029, reglages-installation tickets 02 à 04) : un
// champ par réglage, l'origine de sa valeur, le retour à la valeur du fichier, et
// l'historique de l'onglet, le plus récent d'abord (RI6, RI7, RI10). Un secret
// n'est jamais réaffiché : champ masqué, vide, remplacé seulement par ressaisie
// (RI12). Remplacer l'identifiant ou le secret d'un fournisseur activé demande
// une confirmation (RI18). Contrôles de @app/shared (installation-settings.ts),
// les mêmes que l'API (RI13).
import {
  checkRevertToFile,
  checkSettingValue,
  type InstallationSetting,
  type InstallationSettingChangeDto,
  type InstallationSettingDto,
  isNightlyRunSetting,
  isSecretSetting,
  needsReplaceConfirmation,
  nightlyRunBounds,
  settingProvider,
} from '@app/shared';
import { type InputHTMLAttributes, useState } from 'react';
import { api } from './api';
import { ErrorMessage, installationSettingRefusalError, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { formatDateTime } from './team-section';
import { useUnsavedForm } from './unsaved-changes';

const LABELS = {
  assistantUrl: 'installationSetting.assistantUrl',
  assistantModel: 'installationSetting.assistantModel',
  googleClientId: 'installationSetting.googleClientId',
  googleClientSecret: 'installationSetting.googleClientSecret',
  microsoftClientId: 'installationSetting.microsoftClientId',
  microsoftClientSecret: 'installationSetting.microsoftClientSecret',
  orientationNightlyTime: 'installationSetting.orientationNightlyTime',
  orientationAttempts: 'installationSetting.orientationAttempts',
  orientationRetryDelayMinutes: 'installationSetting.orientationRetryDelayMinutes',
} as const satisfies Record<InstallationSetting, string>;
const HINTS = {
  assistantUrl: 'installationSetting.assistantUrlHint',
  assistantModel: 'installationSetting.assistantModelHint',
  googleClientId: 'installationSetting.clientIdHint',
  googleClientSecret: 'installationSetting.clientSecretHint',
  microsoftClientId: 'installationSetting.clientIdHint',
  microsoftClientSecret: 'installationSetting.clientSecretHint',
  orientationNightlyTime: 'installationSetting.orientationNightlyTimeHint',
  orientationAttempts: 'installationSetting.orientationAttemptsHint',
  orientationRetryDelayMinutes: 'installationSetting.orientationRetryDelayMinutesHint',
} as const satisfies Record<InstallationSetting, string>;

/** Champ de saisie d'un réglage ; un nombre est borné comme dans @app/shared (AO53). */
function inputProps(setting: InstallationSetting): InputHTMLAttributes<HTMLInputElement> {
  if (isSecretSetting(setting)) return { type: 'password' };
  if (setting === 'assistantUrl') return { type: 'url' };
  if (!isNightlyRunSetting(setting)) return { type: 'text' };
  if (setting === 'orientationNightlyTime') return { type: 'time' };
  const { min, max } = nightlyRunBounds(setting);
  return { type: 'number', inputMode: 'numeric', step: 1, min, max };
}

interface InstallationSettingFormProps {
  setting: InstallationSettingDto;
  providerEnabled?: boolean;
  onChanged: () => Promise<void>;
}
type Outcome = 'saved' | 'reverted';

/**
 * Un réglage ; `onChanged` relit l'onglet après un enregistrement ou un retour
 * au fichier. `providerEnabled` : fournisseur du réglage activé (RI17, RI18).
 * La valeur enregistrée recrée le champ, qui repart de la valeur effective ; le
 * résultat est gardé ici pour rester affiché ensuite.
 */
export function InstallationSettingForm(props: InstallationSettingFormProps) {
  const [done, setDone] = useState<Outcome | null>(null);
  const { value, replaced } = props.setting;
  return <SettingFields key={`${value}:${replaced?.at ?? ''}`} {...props} done={done} setDone={setDone} />;
}

function SettingFields({
  setting,
  providerEnabled = false,
  onChanged,
  done,
  setDone,
}: InstallationSettingFormProps & { done: Outcome | null; setDone: (done: Outcome | null) => void }) {
  const { t, locale } = useI18n();
  const secret = isSecretSetting(setting.setting);
  // Un secret n'est jamais renvoyé : son champ part vide (RI12).
  const [value, setValue] = useState(setting.value);
  const [error, setError] = useState<UiError | null>(null);
  // Valeur contrôlée en attente de la confirmation de remplacement (RI18).
  const [pending, setPending] = useState<string | null>(null);
  const unchanged = secret ? value.trim() === '' : value.trim() === setting.value;
  const provider = settingProvider(setting.setting);
  const nightlyRun = isNightlyRunSetting(setting.setting) ? setting.setting : null;

  async function persist(checked: string): Promise<boolean> {
    try {
      await api.setInstallationSetting(setting.setting, checked);
      setError(null);
      setDone('saved');
      if (secret) setValue('');
      await onChanged();
      return true;
    } catch (e) {
      setError(toUiError(e));
      return false;
    }
  }

  const submit = useUnsavedForm({ value }, async () => {
    if (unchanged) return true;
    setDone(null);
    const checked = checkSettingValue(setting.setting, value);
    if ('refusal' in checked) {
      setError(installationSettingRefusalError(checked.refusal));
      return false;
    }
    if (needsReplaceConfirmation(setting.setting, providerEnabled)) {
      setPending(checked.value);
      return false;
    }
    const saved = await persist(checked.value);
    return saved && secret ? { value: '' } : saved;
  });

  async function revert() {
    setDone(null);
    const refusal = checkRevertToFile(setting.setting, setting.fileHasValue, providerEnabled);
    if (refusal) {
      setError(installationSettingRefusalError(refusal));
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
  const confirmId = `${id}-confirm`;
  const providerName = provider ? t(`provider.${provider}`) : '';
  return (
    // noValidate : une adresse mal formée reçoit le message de l'application (RI13).
    <form className="stacked invite" noValidate onSubmit={submit}>
      <label htmlFor={id}>{t(LABELS[setting.setting])}</label>
      <input
        id={id}
        {...inputProps(setting.setting)}
        value={value}
        autoComplete={secret ? 'new-password' : 'off'}
        placeholder={secret && setting.hasValue ? '••••••••' : undefined}
        onChange={(e) => {
          setValue(e.target.value);
          setError(null);
          setDone(null);
        }}
      />
      <small>{t(HINTS[setting.setting], nightlyRun ? nightlyRunBounds(nightlyRun) : undefined)}</small>
      <small className="badge">
        {setting.replaced
          ? t('installationSetting.replaced', { date: formatDateTime(locale, setting.replaced.at), name: setting.replaced.byName })
          : t('installationSetting.fromFile')}
        {secret && <> · {t(setting.hasValue ? 'installationSetting.secretSet' : 'installationSetting.secretMissing')}</>}
      </small>
      <ErrorMessage error={error} />
      {done && <p className="notice">{t(`installationSetting.${done}${nightlyRun ? 'ForNextNight' : ''}`)}</p>}
      {pending !== null ? (
        <span role="alertdialog" aria-labelledby={confirmId} className="confirm team-controls">
          <span id={confirmId}>{t('installationSetting.replaceConfirm', { provider: providerName })}</span>
          <button type="button" autoFocus onClick={() => setPending(null)}>
            {t('common.cancel')}
          </button>
          <button
            type="button"
            className="danger"
            onClick={() => {
              const checked = pending;
              setPending(null);
              void persist(checked);
            }}
          >
            {t('installationSetting.replaceConfirmButton')}
          </button>
        </span>
      ) : (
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
      )}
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
                {isSecretSetting(change.setting) ? (
                  // Un secret n'apparaît jamais dans l'historique (RI12).
                  <td colSpan={2}>
                    {t('installationSetting.history.secretChanged')}
                    {change.revertedToFile && <small> {t('installationSetting.history.revertedToFile')}</small>}
                  </td>
                ) : (
                  <>
                    <td>{shown(change.oldValue)}</td>
                    <td>
                      {shown(change.newValue)}
                      {change.revertedToFile && <small> {t('installationSetting.history.revertedToFile')}</small>}
                    </td>
                  </>
                )}
                <td>{change.changedByName}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </>
  );
}
