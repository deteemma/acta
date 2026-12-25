// Avis d'orientation de l'assistant, dans l'onglet « Actions suggérées » du
// Parcours (spécification « L'assistant qui oriente le BA », AO17 à AO20 ;
// variante C de la maquette) ; ses propositions se retiennent (AO25, AO26). Le
// même pour tous les membres ; le texte garde sa langue de rédaction, les
// libellés suivent celle du lecteur (AO14).
import {
  type BabokDto,
  findBabokElement,
  type InitiativeDto,
  type OrientationAdviceDto,
  orientationReadLabel,
  suggestedActionText,
  themeName,
} from '@app/shared';
import { RefreshCw, Sparkles } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useState } from 'react';
import { BabokPreview } from './actions';
import { api } from './api';
import { isOrientationOffered } from './auth';
import { toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { ProposalCards } from './proposal-card';
import { QuestioningButton, useQuestioningSession } from './questioning-session';
import { useScreens } from './screens';

/**
 * Dernier avis d'orientation de l'initiative, relu quand elle change (AO19) ou
 * par `reload` (proposition retenue, AO26) : undefined tant qu'il se charge, null
 * sans avis ou sans cette fonction (AO4, AO20).
 */
export function useOrientationAdvice(initiative: InitiativeDto): {
  advice: OrientationAdviceDto | null | undefined;
  error: UiError | null;
  reload: () => void;
} {
  const [loaded, setLoaded] = useState<{ initiativeId: string; advice: OrientationAdviceDto | null; error: UiError | null } | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  const offered = isOrientationOffered();
  useEffect(() => {
    if (!offered) return;
    let current = true;
    const initiativeId = initiative.id;
    api.getOrientationAdvice(initiativeId).then(
      ({ advice }) => current && setLoaded({ initiativeId, advice, error: null }),
      (e: unknown) => current && setLoaded({ initiativeId, advice: null, error: toUiError(e) }),
    );
    return () => {
      current = false;
    };
  }, [initiative, offered, version]);
  if (!offered) return { advice: null, error: null, reload };
  // Relu après une proposition retenue : l'avis affiché reste en place pendant la lecture.
  if (loaded?.initiativeId !== initiative.id) return { advice: undefined, error: null, reload };
  return { ...loaded, reload };
}

/** L'avis complet ; `children` : les actions suggérées des règles fixes, sous « Ce qui est à faire » (AO18). */
export function OrientationAdvice({
  advice,
  data,
  babok,
  myId,
  onProposalsChanged,
  children,
}: {
  advice: OrientationAdviceDto;
  data: InitiativeData;
  babok: BabokDto;
  /** Pour la marque « Écartée par vous » (AO28). */
  myId: string | null;
  /** Une proposition vient d'être retenue (AO26), écartée, ou l'on est revenu sur ce choix (AO28) : l'avis se relit. */
  onProposalsChanged: () => void;
  children: ReactNode;
}) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const initiativeId = data.initiative.id;
  const questioning = useQuestioningSession(initiativeId);
  return (
    <article className="orientation" aria-label={t('orientation.kicker')}>
      <header className="orientation-head">
        <span className="assistant-advice-kicker">
          <Sparkles aria-hidden="true" /> {t('orientation.kicker')}
        </span>
        <small className="muted">{orientationReadLabel(locale, new Date(advice.readAt), new Date())}</small>
      </header>
      {advice.changed && (
        <p className="assistant-warning assistant-changed">
          <RefreshCw aria-hidden="true" />
          <span>
            {t('orientation.changed')} {advice.renewable && t('orientation.nextNight')}
          </span>
        </p>
      )}
      <div className="orientation-summary">
        <section>
          <h3>{t('orientation.situation')}</h3>
          <p className="orientation-text">{advice.situation}</p>
        </section>
        <section className="orientation-theme">
          <h3>{t('orientation.theme')}</h3>
          <p className="orientation-theme-name">
            <span className="theme-number is-used">{advice.theme}</span> <strong>{themeName(locale, advice.theme)}</strong>
          </p>
          <p className="orientation-text">{advice.themeReason}</p>
          <div className="questioning-actions">
            <button type="button" onClick={() => void goTo({ kind: 'theme', initiativeId, theme: advice.theme })}>
              {t('theme.openThis')}
            </button>
            {/* La séance s'ouvre sur l'écran du thème désigné (AO35). */}
            <QuestioningButton initiative={data.initiative} theme={advice.theme} state={questioning} />
          </div>
        </section>
      </div>
      <div className="orientation-table">
        <section>
          <h3>{t('orientation.toDo')}</h3>
          <ul className="orientation-to-do">
            {advice.toDo.map(({ taskId, text, suggestedAction }, index) => {
              const task = findBabokElement(babok, taskId);
              return (
                <li key={index}>
                  {task && <BabokPreview element={task} />}
                  <p className="orientation-text">{text}</p>
                  {suggestedAction && (
                    <small className="muted">
                      {t('orientation.matchesSuggested', {
                        title: suggestedActionText(babok, locale, suggestedAction).title,
                        rule: suggestedAction.rule,
                      })}
                    </small>
                  )}
                </li>
              );
            })}
          </ul>
          {children}
        </section>
        <ProposalCards list={advice} source={{ adviceId: advice.id }} data={data} babok={babok} myId={myId} onChanged={onProposalsChanged} />
      </div>
      <p className="assistant-nature">{t('orientation.nature')}</p>
    </article>
  );
}

/** Rappel sur l'écran du thème désigné (AO20). */
export function DesignatedThemeReminder({ advice }: { advice: OrientationAdviceDto }) {
  const { t } = useI18n();
  return (
    <p className="orientation-reminder">
      <span className="assistant-advice-kicker">
        <Sparkles aria-hidden="true" /> {t('orientation.themeBadge')}
      </span>{' '}
      <span>{advice.themeReason}</span>
    </p>
  );
}
