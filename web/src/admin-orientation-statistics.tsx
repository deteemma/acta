// Chiffres de l'avis d'orientation et des guides de l'assistant, dans l'onglet
// « Assistant » de l'administration (spécification « L'assistant qui oriente le
// BA », AO54 à AO56) : jamais une personne, une initiative ni un contenu. Montrés
// seulement si les avis sont proposés (AO4).
import {
  type AdvicePeriodStatistics,
  ASSISTANT_STATISTICS_RECENT_DAYS,
  type AssistantGuideName,
  type GuideStatistics,
  type LastNight,
  type OrientationStatisticsDto,
  PROPOSAL_KINDS,
  PROPOSAL_OUTCOMES,
  type SessionStatistics,
  themeName,
  type ThemeNumber,
} from '@app/shared';
import { type ReactNode, useEffect, useState } from 'react';
import { api } from './api';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { formatNumber, useDuration } from './statistics-format';
import { formatDateTime } from './team-section';

export function OrientationStatistics() {
  const { t } = useI18n();
  const [statistics, setStatistics] = useState<OrientationStatisticsDto | null>(null);
  const [error, setError] = useState<UiError | null>(null);

  useEffect(() => {
    api.getOrientationStatistics().then(setStatistics, (e: unknown) => setError(toUiError(e)));
  }, []);

  return (
    <>
      <h3>{t('admin.orientation.title')}</h3>
      <p>
        <small>{t('admin.orientation.hint')}</small>
      </p>
      <ErrorMessage error={error} />
      {statistics === null ? (
        !error && <p>{t('common.loading')}</p>
      ) : (
        <>
          <LastNightView lastNight={statistics.lastNight} />
          <AdviceTable last30Days={statistics.last30Days} sinceStart={statistics.sinceStart} />
          <p>
            <small>{t('admin.guide.pendingHint')}</small>
          </p>
          <GuideVersions guide="orientation" guides={statistics.guides} none={t('admin.guide.noProposal')} />
          <h3>{t('admin.questioning.title')}</h3>
          <GuideVersions guide="questioning" guides={statistics.guides} none={t('admin.questioning.none')} />
        </>
      )}
    </>
  );
}

/** Début, fin (ou « en cours ») et initiatives traitées du dernier passage de nuit, puis avis en attente de tous les passages (AO54). */
function LastNightView({ lastNight }: { lastNight: LastNight | null }) {
  const { t, locale } = useI18n();
  return (
    <>
      <h4>{t('admin.orientation.lastNight')}</h4>
      {lastNight === null ? (
        <p>
          <small>{t('admin.orientation.lastNight.none')}</small>
        </p>
      ) : (
        <ul className="links dense-list">
          <li>{t('admin.orientation.lastNight.start', { date: formatDateTime(locale, lastNight.startedAt) })}</li>
          <li>
            {lastNight.endedAt === null
              ? t('admin.orientation.lastNight.running')
              : t('admin.orientation.lastNight.end', { date: formatDateTime(locale, lastNight.endedAt) })}
          </li>
          <li>
            {t('admin.orientation.lastNight.treated', {
              treated: formatNumber(locale, lastNight.treatedCount),
              queued: formatNumber(locale, lastNight.queuedCount),
            })}
          </li>
          <li>{t('admin.orientation.lastNight.waiting', { waiting: formatNumber(locale, lastNight.waitingCount) })}</li>
        </ul>
      )}
    </>
  );
}

/** Une ligne par chiffre, une colonne par période, comme les demandes (AO54). */
function AdviceTable({ last30Days, sinceStart }: Pick<OrientationStatisticsDto, 'last30Days' | 'sinceStart'>) {
  const { t, locale } = useI18n();
  const duration = useDuration();
  const row = (label: string, hint: string | null, value: (period: AdvicePeriodStatistics) => string) => (
    <tr>
      <th scope="row">
        {label}
        {hint && <small> · {hint}</small>}
      </th>
      <td>{value(last30Days)}</td>
      <td>{value(sinceStart)}</td>
    </tr>
  );
  return (
    <table className="change-table assistant-statistics">
      <thead>
        <tr>
          <th scope="col">{t('admin.assistant.metric')}</th>
          <th scope="col">{t('admin.assistant.last30Days', { days: ASSISTANT_STATISTICS_RECENT_DAYS })}</th>
          <th scope="col">{t('admin.assistant.sinceStart')}</th>
        </tr>
      </thead>
      <tbody>
        {row(t('admin.orientation.produced'), null, (p) => formatNumber(locale, p.produced))}
        {row(t('admin.orientation.failed'), t('admin.orientation.failedHint'), (p) => formatNumber(locale, p.failed))}
        {row(t('admin.orientation.averageTime'), t('admin.orientation.averageTimeHint'), (p) => duration(p.averageSeconds))}
      </tbody>
    </table>
  );
}

/** Chiffres d'un guide, version par version, la plus récente d'abord (AO55) ; `none` s'il n'y en a pas. */
function GuideVersions({ guide, guides, none }: { guide: AssistantGuideName; guides: readonly GuideStatistics[]; none: string }) {
  const { t } = useI18n();
  const shown = guides.filter((g) => g.guide === guide);
  if (shown.length === 0) {
    return (
      <p>
        <small>{none}</small>
      </p>
    );
  }
  return [...new Set(shown.map((g) => g.version))].map((version) => {
    const themes = shown.filter((g) => g.version === version);
    return (
      <section key={version ?? ''}>
        <h4>{version === null ? t('admin.guide.versionUnknown') : t('admin.guide.version', { version })}</h4>
        <SessionsTable themes={themes} />
        {/* Sans tour abouti, une séance n'a pas de proposition. */}
        {version !== null && <ProposalsTable themes={themes} />}
      </section>
    );
  });
}

function GuideTable({ columns, children }: { columns: readonly string[]; children: ReactNode }) {
  return (
    <table className="change-table guide-statistics">
      <thead>
        <tr>
          {columns.map((column) => (
            <th key={column} scope="col">
              {column}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>{children}</tbody>
    </table>
  );
}

function useThemeLabel() {
  const { locale } = useI18n();
  return (theme: ThemeNumber) => `${theme}. ${themeName(locale, theme)}`;
}

/** Séances du questionnement, un thème par ligne ; rien pour le guide de l'avis d'orientation. */
function SessionsTable({ themes }: { themes: readonly GuideStatistics[] }) {
  const { t, locale } = useI18n();
  const themeLabel = useThemeLabel();
  const rows = themes.flatMap(({ theme, sessions }) => (sessions ? [{ theme, sessions }] : []));
  if (rows.length === 0) return null;
  const cells = ({ open, abandoned, concluded, averageTurns, concludedByAuthor, concludedByAssistant }: SessionStatistics) => [
    open,
    abandoned,
    concluded,
    averageTurns,
    concludedByAuthor,
    concludedByAssistant,
  ];
  return (
    <GuideTable
      columns={[
        t('admin.guide.theme'),
        t('admin.questioning.open'),
        t('admin.questioning.abandoned'),
        t('admin.questioning.concluded'),
        t('admin.questioning.averageTurns'),
        t('admin.questioning.concludedByAuthor'),
        t('admin.questioning.concludedByAssistant'),
      ]}
    >
      {rows.map(({ theme, sessions }) => (
        <tr key={theme}>
          <th scope="row">{themeLabel(theme)}</th>
          {cells(sessions).map((value, i) => (
            <td key={i}>{value === null ? t('admin.assistant.noMeasure') : formatNumber(locale, value)}</td>
          ))}
        </tr>
      ))}
    </GuideTable>
  );
}

/** Propositions par thème et par sorte ; seules les sortes proposées ont une ligne. */
function ProposalsTable({ themes }: { themes: readonly GuideStatistics[] }) {
  const { t, locale } = useI18n();
  const themeLabel = useThemeLabel();
  const rows = themes.flatMap(({ theme, proposals }) =>
    PROPOSAL_KINDS.map((kind) => ({ theme, kind, counts: proposals[kind] })).filter(({ counts }) => PROPOSAL_OUTCOMES.some((o) => counts[o] > 0)),
  );
  if (rows.length === 0) {
    return (
      <p>
        <small>{t('admin.guide.noProposal')}</small>
      </p>
    );
  }
  return (
    <GuideTable columns={[t('admin.guide.theme'), t('admin.guide.kind'), ...PROPOSAL_OUTCOMES.map((o) => t(`admin.guide.outcome.${o}`))]}>
      {rows.map(({ theme, kind, counts }) => (
        <tr key={`${theme}:${kind}`}>
          <th scope="row">{themeLabel(theme)}</th>
          <td>{t(`proposalKind.${kind}`)}</td>
          {PROPOSAL_OUTCOMES.map((outcome) => (
            <td key={outcome}>{formatNumber(locale, counts[outcome])}</td>
          ))}
        </tr>
      ))}
    </GuideTable>
  );
}
