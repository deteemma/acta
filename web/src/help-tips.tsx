// Bulles d'aide (spécification « thèmes », TH30 à TH32, TH36) : un seul
// composant, pour les entrées de la colonne de gauche et pour les deux icônes de
// l'approche et de l'Extension Agile (ticket 15). La bulle apparaît après un
// temps d'arrêt du pointeur, à droite de la colonne sans cacher l'arborescence ;
// elle laisse passer les clics et se ferme au moindre geste (mouvement, clic,
// défilement, Échap). Au clavier, elle suit le focus ; au toucher, jamais.
import { fixedEntryHelpTip, type HelpTip, type HelpTipEntry } from '@app/shared';
import {
  type ButtonHTMLAttributes,
  type FocusEvent,
  type PointerEvent,
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import { useI18n } from './i18n';

/** Délai des bulles d'aide de la colonne (TH32). */
export const HELP_TIP_DELAY = 700;

export interface HelpTipOptions {
  /** Temps d'arrêt avant la bulle, en millisecondes ; par défaut celui des bulles d'aide (TH32). */
  delay?: number;
  /** Bulle affichée même quand la personne a coupé les bulles d'aide (icônes, TH36). */
  ignoreSetting?: boolean;
}

/** Ce qu'un déclencheur reçoit : à étaler sur la ligne pointée et sur l'élément qui prend le focus (souvent le même). */
export interface HelpTipTriggers {
  pointer: {
    onPointerEnter?: (event: PointerEvent<HTMLElement>) => void;
    onPointerMove?: (event: PointerEvent<HTMLElement>) => void;
    onPointerLeave?: () => void;
  };
  focus: {
    onFocus?: (event: FocusEvent<HTMLElement>) => void;
    onBlur?: (event: FocusEvent<HTMLElement>) => void;
    'aria-describedby'?: string;
  };
}

type Describe = () => HelpTip | null;
type Trigger = (key: string, describe: Describe, options?: HelpTipOptions) => HelpTipTriggers;

const HelpTipContext = createContext<Trigger | null>(null);

interface Shown {
  key: string;
  tip: HelpTip;
  anchor: DOMRect;
  /** Le déclencheur est dans la colonne de gauche : bulle à droite de celle-ci. */
  sidebarRight: number | null;
}

const NO_TRIGGERS: HelpTipTriggers = { pointer: {}, focus: {} };
/** Écart entre la bulle et ce qu'elle décrit. */
const GAP = 8;

/** `enabled` : réglage de la personne (TH32) ; sans effet sur les bulles `ignoreSetting`. */
export function HelpTipsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [shown, setShown] = useState<(Shown & { ignoreSetting: boolean }) | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const id = useId();

  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    setShown(null);
  }, []);

  // Défilement, Échap ou clic n'importe où : la bulle se ferme.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && hide();
    window.addEventListener('scroll', hide, true);
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('pointerdown', hide, true);
    window.addEventListener('resize', hide);
    return () => {
      window.removeEventListener('scroll', hide, true);
      window.removeEventListener('keydown', onKey, true);
      window.removeEventListener('pointerdown', hide, true);
      window.removeEventListener('resize', hide);
      window.clearTimeout(timer.current);
    };
  }, [hide]);

  const trigger = useCallback<Trigger>(
    (key, describe, options = {}) => {
      const ignoreSetting = options.ignoreSetting ?? false;
      if (!enabled && !ignoreSetting) return NO_TRIGGERS;
      const delay = options.delay ?? HELP_TIP_DELAY;
      const schedule = (element: HTMLElement) => {
        hide();
        timer.current = window.setTimeout(() => {
          const tip = describe();
          if (!tip || !element.isConnected) return;
          const sidebar = element.closest('.sidebar');
          setShown({
            key,
            tip,
            anchor: element.getBoundingClientRect(),
            sidebarRight: sidebar ? sidebar.getBoundingClientRect().right : null,
            ignoreSetting,
          });
        }, delay);
      };
      // Souris seulement : jamais au toucher ni au stylet (TH32).
      const onPointer = (event: PointerEvent<HTMLElement>) => {
        if (event.pointerType === 'mouse') schedule(event.currentTarget);
      };
      return {
        pointer: {
          onPointerEnter: onPointer,
          // Le moindre mouvement ferme la bulle ; elle revient après un nouvel arrêt.
          onPointerMove: onPointer,
          onPointerLeave: hide,
        },
        focus: {
          onFocus: (event) => {
            if (event.target !== event.currentTarget) return;
            // Focus donné au clavier seulement : un clic ou un toucher n'affiche rien.
            if (event.currentTarget.matches(':focus-visible')) schedule(event.currentTarget);
          },
          onBlur: (event) => {
            if (event.target === event.currentTarget) hide();
          },
          'aria-describedby': shown?.key === key ? id : undefined,
        },
      };
    },
    [enabled, hide, id, shown?.key],
  );

  const visible = shown && (enabled || shown.ignoreSetting) ? shown : null;
  return (
    <HelpTipContext.Provider value={trigger}>
      {children}
      {visible && <Bubble key={visible.key} id={id} shown={visible} />}
    </HelpTipContext.Provider>
  );
}

function Bubble({ id, shown }: { id: string; shown: Shown }) {
  const ref = useRef<HTMLDivElement>(null);
  const { anchor, sidebarRight, tip } = shown;
  // À droite de la colonne, à hauteur de la ligne ; hors de la colonne (« Rechercher »), dessous.
  const [position, setPosition] = useState(() =>
    sidebarRight !== null ? { top: anchor.top, left: sidebarRight + GAP } : { top: anchor.bottom + GAP, left: anchor.left },
  );
  // Toujours entière dans la fenêtre.
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const top = Math.max(GAP, Math.min(position.top, window.innerHeight - box.height - GAP));
    const left = Math.max(GAP, Math.min(position.left, window.innerWidth - box.width - GAP));
    if (top !== position.top || left !== position.left) setPosition({ top, left });
  }, [position]);
  return createPortal(
    <div ref={ref} id={id} className="help-tip" role="tooltip" style={position}>
      <strong>{tip.title}</strong>
      <p>{tip.text}</p>
      {tip.places.length > 0 && (
        <ul className="help-tip-places">
          {tip.places.map((place) => (
            <li key={place}>{place}</li>
          ))}
        </ul>
      )}
    </div>,
    document.body,
  );
}

/** Déclencheurs d'une bulle d'aide ; `key` distingue chaque entrée. */
export function useHelpTip(): Trigger {
  const trigger = useContext(HelpTipContext);
  if (!trigger) throw new Error('useHelpTip() hors de HelpTipsProvider');
  return trigger;
}

/** Interrupteur « Bulles d'aide » (TH32), près du choix de la langue. */
export function HelpTipsToggle({ enabled, onChange }: { enabled: boolean; onChange: (enabled: boolean) => void }) {
  const { t } = useI18n();
  return (
    <label className="help-tips-toggle">
      <input type="checkbox" role="switch" checked={enabled} onChange={(e) => onChange(e.target.checked)} />
      {t('helpTips.toggle')}
    </label>
  );
}

/** Bouton d'une entrée fixe (Parcours, Assistant, Mes actions…, « Rechercher ») et sa bulle (TH30). */
export function HelpTipButton({ entry, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { entry: HelpTipEntry }) {
  const { locale } = useI18n();
  const tip = useHelpTip()(`entry:${entry}`, () => fixedEntryHelpTip(locale, entry));
  return <button type="button" {...button} {...tip.pointer} {...tip.focus} />;
}
