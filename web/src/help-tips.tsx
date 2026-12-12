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
  };
}

/** Contenu de la bulle, calculé seulement quand elle apparaît. */
type DescribeTip = () => HelpTip | null;
/** Déclencheurs d'une bulle : stable tant que le réglage ne change pas, pour ne pas redessiner l'arborescence. */
type MakeTriggers = (describe: DescribeTip, options?: HelpTipOptions) => HelpTipTriggers;

const HelpTipContext = createContext<MakeTriggers | null>(null);

/** Bulle à l'écran, à sa place. */
interface PlacedTip {
  tip: HelpTip;
  top: number;
  left: number;
  ignoreSetting: boolean;
}

const NO_TRIGGERS: HelpTipTriggers = { pointer: {}, focus: {} };
/** Écart entre la bulle et ce qu'elle décrit. */
const GAP = 8;

/**
 * Place de la bulle : à droite de la colonne, à hauteur de la ligne ; hors de la
 * colonne (« Rechercher »), dessous. Null si elle ne tient pas à droite de la
 * colonne (fenêtre étroite) : elle cacherait l'arborescence (TH32).
 */
function placeFor(element: HTMLElement): { top: number; left: number } | null {
  const box = element.getBoundingClientRect();
  const sidebar = element.closest('.sidebar');
  if (!sidebar) return { top: box.bottom + GAP, left: box.left };
  const left = sidebar.getBoundingClientRect().right + GAP;
  // Largeur de la bulle, lue dans la feuille de style (--help-tip-width-rem), pour savoir si elle tient à droite.
  const root = getComputedStyle(document.documentElement);
  const width = parseFloat(root.getPropertyValue('--help-tip-width-rem')) * parseFloat(root.fontSize);
  return left + width + GAP <= window.innerWidth ? { top: box.top, left } : null;
}

/** `enabled` : réglage de la personne (TH32) ; sans effet sur les bulles `ignoreSetting`. */
export function HelpTipsProvider({ enabled, children }: { enabled: boolean; children: ReactNode }) {
  const [placed, setPlaced] = useState<PlacedTip | null>(null);
  const timer = useRef<number | undefined>(undefined);
  // Élément décrit : il reçoit aria-describedby tant que la bulle est là.
  const described = useRef<HTMLElement | null>(null);
  const id = useId();

  const hide = useCallback(() => {
    window.clearTimeout(timer.current);
    described.current?.removeAttribute('aria-describedby');
    described.current = null;
    setPlaced(null);
  }, []);

  // Défilement, Échap, clic n'importe où ou fenêtre redimensionnée : la bulle se ferme.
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

  const makeTriggers = useCallback<MakeTriggers>(
    (describe, options = {}) => {
      const ignoreSetting = options.ignoreSetting ?? false;
      if (!enabled && !ignoreSetting) return NO_TRIGGERS;
      const delay = options.delay ?? HELP_TIP_DELAY;
      const schedule = (element: HTMLElement) => {
        hide();
        timer.current = window.setTimeout(() => {
          const tip = describe();
          const place = element.isConnected ? placeFor(element) : null;
          if (!tip || !place) return;
          element.setAttribute('aria-describedby', id);
          described.current = element;
          setPlaced({ tip, ...place, ignoreSetting });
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
        },
      };
    },
    [enabled, hide, id],
  );

  // Bulles coupées par la personne : celle à l'écran disparaît aussitôt.
  const visible = placed && (enabled || placed.ignoreSetting) ? placed : null;
  return (
    <HelpTipContext.Provider value={makeTriggers}>
      {children}
      {visible && <Bubble key={`${visible.top}:${visible.left}:${visible.tip.title}`} id={id} placed={visible} />}
    </HelpTipContext.Provider>
  );
}

function Bubble({ id, placed }: { id: string; placed: PlacedTip }) {
  const ref = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState({ top: placed.top, left: placed.left });
  // Toujours entière dans la fenêtre, en hauteur (en largeur, placeFor l'a vérifié pour la colonne).
  useLayoutEffect(() => {
    const box = ref.current?.getBoundingClientRect();
    if (!box) return;
    const top = Math.max(GAP, Math.min(position.top, window.innerHeight - box.height - GAP));
    const left = Math.max(GAP, Math.min(position.left, window.innerWidth - box.width - GAP));
    if (top !== position.top || left !== position.left) setPosition({ top, left });
  }, [position]);
  const { tip } = placed;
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
      {tip.hint && <p className="help-tip-hint">{tip.hint}</p>}
    </div>,
    document.body,
  );
}

/** Fabrique des déclencheurs de bulle d'aide. */
export function useHelpTipTriggers(): MakeTriggers {
  const makeTriggers = useContext(HelpTipContext);
  if (!makeTriggers) throw new Error('useHelpTipTriggers() hors de HelpTipsProvider');
  return makeTriggers;
}

/** Appelle les deux gestionnaires : celui de l'appelant, puis celui de la bulle. */
function both<E>(own: ((event: E) => void) | undefined, tip: ((event: E) => void) | undefined) {
  return own && tip ? (event: E) => (own(event), tip(event)) : (own ?? tip);
}

/** Bouton d'une entrée fixe (Parcours, Assistant, Mes actions…, « Rechercher ») et sa bulle (TH30). */
export function HelpTipButton({ entry, ...button }: ButtonHTMLAttributes<HTMLButtonElement> & { entry: HelpTipEntry }) {
  const { locale } = useI18n();
  const { pointer, focus } = useHelpTipTriggers()(() => fixedEntryHelpTip(locale, entry));
  return (
    <button
      type="button"
      {...button}
      onPointerEnter={both(button.onPointerEnter, pointer.onPointerEnter)}
      onPointerMove={both(button.onPointerMove, pointer.onPointerMove)}
      onPointerLeave={both(button.onPointerLeave, pointer.onPointerLeave)}
      onFocus={both(button.onFocus, focus.onFocus)}
      onBlur={both(button.onBlur, focus.onBlur)}
    />
  );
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
