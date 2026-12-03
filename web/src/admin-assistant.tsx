// Onglet « Assistant » de l'administration (carte « assistant », ticket 21 ;
// spécification AS32 à AS34) : les quatre paramètres, bornés par @app/shared
// (assistant-admin.ts), et les chiffres globaux, jamais une demande ni par
// personne ni par initiative. Montré dès que la clé de Hermes est dans .env : en
// tête, l'adresse de l'assistant, Réglage d'installation (ADR-0029) ; paramètres
// et chiffres seulement une fois l'assistant installé (AS25).
import {
  ASSISTANT_FAILURE_REASONS,
  ASSISTANT_MODES,
  ASSISTANT_REQUEST_STATUSES,
  ASSISTANT_SETTING_FIELDS,
  ASSISTANT_SETTINGS_BOUNDS,
  ASSISTANT_SETTINGS_DEFAULTS,
  ASSISTANT_STATISTICS_RECENT_DAYS,
  ASSISTANT_USAGES,
  type AssistantInstallationDto,
  type AssistantPeriodStatistics,
  type AssistantSettingField,
  type AssistantSettings,
  type AssistantStatisticsDto,
  assistantSettingsRefusals,
  UNFINISHED_STATUSES,
} from '@app/shared';
import { Fragment, type ReactNode, useCallback, useEffect, useState } from 'react';
import { InstallationSettingForm, InstallationSettingHistory } from './admin-installation-settings';
import { api } from './api';
import { setAssistantInstalled } from './auth';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { useUnsavedForm } from './unsaved-changes';

type SettingsForm = Record<AssistantSettingField, string>;

const toForm = (settings: AssistantSettings): SettingsForm =>
  Object.fromEntries(ASSISTANT_SETTING_FIELDS.map((field) => [field, String(settings[field])])) as SettingsForm;

/** Un champ vide n'est pas 0 : il est refusé comme hors bornes. */
const toSettings = (form: SettingsForm): AssistantSettings =>
  Object.fromEntries(
    ASSISTANT_SETTING_FIELDS.map((field) => [field, form[field].trim() === '' ? Number.NaN : Number(form[field])]),
  ) as unknown as AssistantSettings;

export function AssistantAdminSection() {
  const { t } = useI18n();
  const [installation, setInstallation] = useState<AssistantInstallationDto | null>(null);
  const [error, setError] = useState<UiError | null>(null);

  // Relue après chaque modification d'un Réglage d'installation (ADR-0029).
  const loadInstallation = useCallback(
    () =>
      api.getAssistantInstallation().then(
        (dto) => {
          setInstallation(dto);
          setAssistantInstalled(dto.installed);
        },
        (e: unknown) => setError(toUiError(e)),
      ),
    [],
  );
  useEffect(() => {
    void loadInstallation();
  }, [loadInstallation]);

  return (
    <section>
      <h2 className="visually-hidden">{t('admin.assistant')}</h2>
      <p>
        <small>{t('admin.assistantHint')}</small>
      </p>
      <ErrorMessage error={error} />
      <h3>{t('installationSetting.title')}</h3>
      {installation === null ? (
        !error && <p>{t('common.loading')}</p>
      ) : (
        <>
          {installation.settings.map((setting) => (
            // Valeur enregistrée : le champ repart de la valeur effective.
            <InstallationSettingForm
              key={`${setting.setting}:${setting.value}:${setting.replaced?.at ?? ''}`}
              setting={setting}
              onChanged={loadInstallation}
            />
          ))}
          <InstallationSettingHistory history={installation.history} />
        </>
      )}
      {installation &&
        (installation.installed ? (
          <AssistantSettingsAndStatistics />
        ) : (
          <p>
            <small>{t('admin.assistant.notInstalled')}</small>
          </p>
        ))}
    </section>
  );
}

/** Paramètres et chiffres, seulement quand l'assistant est installé (AS25). */
function AssistantSettingsAndStatistics() {
  const { t } = useI18n();
  const [settings, setSettings] = useState<AssistantSettings | null>(null);
  const [statistics, setStatistics] = useState<AssistantStatisticsDto | null>(null);
  const [error, setError] = useState<UiError | null>(null);

  useEffect(() => {
    api.getAssistantSettings().then(setSettings, (e: unknown) => setError(toUiError(e)));
    api.getAssistantStatistics().then(setStatistics, (e: unknown) => setError(toUiError(e)));
  }, []);

  return (
    <>
      <ErrorMessage error={error} />
      <h3>{t('admin.assistant.settingsTitle')}</h3>
      {settings === null ? (
        !error && <p>{t('common.loading')}</p>
      ) : (
        // Paramètres enregistrés : les champs repartent des valeurs renvoyées par l'API.
        <SettingsFormView key={JSON.stringify(settings)} settings={settings} onSaved={setSettings} />
      )}
      <h3>{t('admin.assistant.statisticsTitle')}</h3>
      <p>
        <small>{t('admin.assistant.statisticsHint')}</small>
      </p>
      {statistics === null ? !error && <p>{t('common.loading')}</p> : <StatisticsView statistics={statistics} />}
    </>
  );
}

function SettingsFormView({
  settings,
  onSaved,
}: {
  settings: AssistantSettings;
  onSaved: (settings: AssistantSettings) => void;
}) {
  const { t, locale } = useI18n();
  const [form, setForm] = useState(() => toForm(settings));
  const [errors, setErrors] = useState<UiError[]>([]);
  const [done, setDone] = useState(false);
  const initial = toForm(settings);
  const unchanged = ASSISTANT_SETTING_FIELDS.every((field) => form[field].trim() === initial[field]);

  const submit = useUnsavedForm(form, async () => {
    if (unchanged) return true;
    setDone(false);
    const next = toSettings(form);
    // Mêmes règles que l'API (@app/shared) : chaque refus avec ses bornes.
    const refusals = assistantSettingsRefusals(next);
    if (refusals.length > 0) {
      setErrors(
        refusals.map((refusal): UiError =>
          refusal.kind === 'outOfBounds'
            ? {
                key: 'admin.assistant.invalid',
                params: {
                  field: t(`admin.assistant.field.${refusal.field}`),
                  min: formatNumber(locale, ASSISTANT_SETTINGS_BOUNDS[refusal.field].min),
                  max: formatNumber(locale, ASSISTANT_SETTINGS_BOUNDS[refusal.field].max),
                },
              }
            : { key: 'admin.assistant.thoroughBelowQuick', params: { quick: formatNumber(locale, next.quickTimeoutMinutes) } },
        ),
      );
      return false;
    }
    try {
      onSaved(await api.setAssistantSettings(next));
      setErrors([]);
      setDone(true);
      return true;
    } catch (e) {
      setErrors([toUiError(e)]);
      return false;
    }
  });

  return (
    // noValidate : une valeur hors des bornes reçoit le message de l'application, pas celui du navigateur.
    <form className="stacked invite" noValidate onSubmit={submit}>
      {ASSISTANT_SETTING_FIELDS.map((field) => {
        const { min, max } = ASSISTANT_SETTINGS_BOUNDS[field];
        return (
          <Fragment key={field}>
            <label>
              {t(`admin.assistant.field.${field}`)}
              <input
                type="number"
                inputMode="numeric"
                min={min}
                max={max}
                step={1}
                value={form[field]}
                onChange={(e) => setForm({ ...form, [field]: e.target.value })}
              />
            </label>
            <small>
              {t(`admin.assistant.range.${field}`, {
                min: formatNumber(locale, min),
                max: formatNumber(locale, max),
                default: formatNumber(locale, ASSISTANT_SETTINGS_DEFAULTS[field]),
              })}
            </small>
          </Fragment>
        );
      })}
      {errors.map((error, i) => (
        <ErrorMessage key={i} error={error} />
      ))}
      {done && <p className="notice">{t('admin.assistant.saved')}</p>}
      <button type="submit" disabled={unchanged}>
        {t('admin.assistant.save')}
      </button>
    </form>
  );
}

/** Nombre écrit selon la langue d'ACTA. */
const formatNumber = (locale: string, value: number) => new Intl.NumberFormat(locale).format(value);

const capitalized = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/** Durée lisible : « 1 h 05 min », « 3 min 12 s », « 45 s » ; « — » sans demande mesurée. */
function useDuration() {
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

/** Un tableau : une ligne par chiffre, une colonne par période (AS33). */
function StatisticsView({ statistics }: { statistics: AssistantStatisticsDto }) {
  const { t, locale } = useI18n();
  const duration = useDuration();
  const { last30Days, sinceStart } = statistics;
  const row = (label: ReactNode, value: (period: AssistantPeriodStatistics) => string) => (
    <tr>
      <th scope="row">{label}</th>
      <td>{value(last30Days)}</td>
      <td>{value(sinceStart)}</td>
    </tr>
  );
  const group = (title: string, hint?: string) => (
    <tr>
      <th scope="rowgroup" colSpan={3}>
        <strong>{title}</strong>
        {hint && <small> · {hint}</small>}
      </th>
    </tr>
  );
  return (
    <>
      <h4>{t('admin.assistant.now')}</h4>
      <ul className="links dense-list">
        {UNFINISHED_STATUSES.map((status) => (
          <li key={status}>
            {t('admin.assistant.nowCount', {
              status: t(`assistantStatus.${status}`),
              n: formatNumber(locale, statistics.current[status]),
            })}
          </li>
        ))}
      </ul>
      <table className="change-table assistant-statistics">
        <thead>
          <tr>
            <th scope="col">{t('admin.assistant.metric')}</th>
            <th scope="col">{t('admin.assistant.last30Days', { days: ASSISTANT_STATISTICS_RECENT_DAYS })}</th>
            <th scope="col">{t('admin.assistant.sinceStart')}</th>
          </tr>
        </thead>
        <tbody>
          {row(<strong>{t('admin.assistant.total')}</strong>, (p) => formatNumber(locale, p.total))}
          {group(t('admin.assistant.byStatus'))}
          {ASSISTANT_REQUEST_STATUSES.map((status) => (
            <Fragment key={status}>{row(t(`assistantStatus.${status}`), (p) => formatNumber(locale, p.byStatus[status]))}</Fragment>
          ))}
          {group(t('admin.assistant.byUsage'))}
          {ASSISTANT_USAGES.map((usage) => (
            <Fragment key={usage}>{row(t(`assistant.usage.${usage}`), (p) => formatNumber(locale, p.byUsage[usage]))}</Fragment>
          ))}
          {group(t('admin.assistant.byMode'))}
          {ASSISTANT_MODES.map((mode) => (
            <Fragment key={mode}>{row(t(`assistant.mode.${mode}`), (p) => formatNumber(locale, p.byMode[mode]))}</Fragment>
          ))}
          {group(t('admin.assistant.averageProcessing'), t('admin.assistant.averageProcessingHint'))}
          {ASSISTANT_MODES.map((mode) => (
            <Fragment key={mode}>
              {row(t(`assistant.mode.${mode}`), (p) => duration(p.averageProcessingSeconds[mode]))}
            </Fragment>
          ))}
          {row(
            <>
              <strong>{t('admin.assistant.averageWait')}</strong>
              <small> · {t('admin.assistant.averageWaitHint')}</small>
            </>,
            (p) => duration(p.averageWaitSeconds),
          )}
          {group(t('admin.assistant.failures'))}
          {ASSISTANT_FAILURE_REASONS.map((reason) => (
            <Fragment key={reason}>
              {row(capitalized(t(`assistantFailure.${reason}`)), (p) => formatNumber(locale, p.failuresByReason[reason]))}
            </Fragment>
          ))}
        </tbody>
      </table>
    </>
  );
}
