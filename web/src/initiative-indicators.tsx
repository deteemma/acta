// Approche d'analyse et Extension Agile de l'initiative (spécification « thèmes »,
// TH33 à TH37) : deux icônes seules, sous le choix de l'initiative, sur tous ses
// écrans. Leur bulle, jamais coupée par l'interrupteur « Bulles d'aide », est
// leur seul libellé ; un clic ouvre la fiche de l'initiative.
import { type InitiativeIndicatorState, type InitiativeDto, initiativeIndicators } from '@app/shared';
import { ChartGantt, CircleDashed, IterationCw, Zap, ZapOff } from 'lucide-react';
import type { ReactNode } from 'react';
import { useHelpTipTriggers } from './help-tips';
import { useI18n } from './i18n';

/** Délai des bulles des deux icônes (TH36), plus court que celui des bulles d'aide. */
const INDICATOR_TIP_DELAY = 400;

const ICONS: Record<InitiativeIndicatorState, ReactNode> = {
  predictive: <ChartGantt />,
  adaptive: <IterationCw />,
  none: <CircleDashed />,
  agileOn: <Zap />,
  agileOff: <ZapOff />,
};

export function InitiativeIndicators({ initiative, onOpenSheet }: { initiative: InitiativeDto; onOpenSheet: () => void }) {
  const { locale } = useI18n();
  const makeTriggers = useHelpTipTriggers();
  return (
    <div className="initiative-indicators">
      {initiativeIndicators(locale, initiative).map(({ state, unset, tip }) => {
        const { pointer, focus } = makeTriggers(() => tip, { delay: INDICATOR_TIP_DELAY, ignoreSetting: true });
        return (
          <button
            key={state}
            type="button"
            className={`indicator${unset ? ' is-unset' : ''}`}
            aria-label={tip.title}
            onClick={onOpenSheet}
            {...pointer}
            {...focus}
          >
            {ICONS[state]}
          </button>
        );
      })}
    </div>
  );
}
