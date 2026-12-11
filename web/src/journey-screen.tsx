// Le Parcours, écran d'accueil de l'initiative (spécification « thèmes », TH13
// à TH15 ; ADR-0033) : onglet « Thèmes », les huit thèmes dans l'ordre, reliés
// par un fil, puis « Hors des thèmes ». Contenu des thèmes calculé par
// @app/shared (themes.ts) à partir des listes de l'initiative, rechargées comme
// l'arborescence.
import {
  isThemeUsed,
  OUTSIDE_THEMES,
  type ThemeContent,
  themeContents,
  themeCountsLabel,
  themeName,
  type ThemePlace,
} from '@app/shared';
import { useMemo } from 'react';
import { ScreenLayout } from './data-screen';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';

/** Les huit thèmes puis « Hors des thèmes », d'après les listes de l'initiative. */
export function useThemeContents(data: InitiativeData): ThemeContent[] {
  return useMemo(() => themeContents(data), [data]);
}

/** Numéro d'un thème : plein s'il est utilisé, au trait sinon (TH15). */
function ThemeNumberBadge({ content }: { content: ThemeContent }) {
  return <span className={`theme-number${isThemeUsed(content) ? ' is-used' : ''}`}>{content.place}</span>;
}

/** Nombres d'un thème, ou « Rien pour l'instant » s'il n'est pas utilisé, sans alerte (TH11, TH15). */
export function ThemeCounts({ content }: { content: ThemeContent }) {
  const { t, locale } = useI18n();
  return <span className="theme-counts">{isThemeUsed(content) ? themeCountsLabel(locale, content) : t('theme.nothingYet')}</span>;
}

/**
 * Écran d'un thème ou de « Hors des thèmes », provisoire : en-tête et nombres
 * seulement ; son contenu arrive au ticket 11 de la carte « thèmes ».
 */
export function ThemeScreen({
  data,
  place,
  onInitiative,
  onJourney,
}: {
  data: InitiativeData;
  place: ThemePlace;
  onInitiative: () => void;
  onJourney: () => void;
}) {
  const { t, locale } = useI18n();
  const content = useThemeContents(data).find((c) => c.place === place);
  const { initiative } = data;
  return (
    <ScreenLayout
      crumbs={[
        { key: 'initiative', label: `${initiative.code} · ${initiative.name}`, onSelect: onInitiative },
        { key: 'journey', label: t('journey.title'), onSelect: onJourney },
      ]}
      // « Hors des thèmes » n'a pas de surtitre (TH25).
      kind={place === OUTSIDE_THEMES ? undefined : t('theme.kicker', { n: place })}
      title={themeName(locale, place)}
    >
      {content && (
        <p>
          <ThemeCounts content={content} />
        </p>
      )}
    </ScreenLayout>
  );
}

/** Onglet « Thèmes » du Parcours (TH15) : ni pourcentage, ni total, ni alerte (TH12). */
export function JourneyThemes({ data, onOpenTheme }: { data: InitiativeData; onOpenTheme: (place: ThemePlace) => void }) {
  const { locale } = useI18n();
  const contents = useThemeContents(data);
  const themes = contents.filter((c) => c.place !== OUTSIDE_THEMES);
  const outside = contents.find((c) => c.place === OUTSIDE_THEMES);
  return (
    <>
      <ol className="journey-themes">
        {themes.map((content) => (
          <li key={content.place}>
            <button type="button" className="journey-theme" onClick={() => onOpenTheme(content.place)}>
              <ThemeNumberBadge content={content} />
              <span>
                <strong>{themeName(locale, content.place)}</strong>
                <ThemeCounts content={content} />
              </span>
            </button>
          </li>
        ))}
      </ol>
      {outside && (
        <p className="journey-outside">
          <button type="button" className="link" onClick={() => onOpenTheme(OUTSIDE_THEMES)}>
            {themeName(locale, OUTSIDE_THEMES)}
          </button>
          <ThemeCounts content={outside} />
        </p>
      )}
    </>
  );
}
