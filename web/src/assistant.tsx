// Assistant (spécification .scratch/assistant/spec.md, textes du ticket 08) : bouton
// « Demander à l'assistant », fenêtre de la demande, onglet « Assistant », fil de
// l'assistant de l'initiative, carte de l'avis et effacement. Absent sans assistant installé (AS25). Composants maison (ADR-0017),
// tokens de design (ADR-0018). Règles dans @app/shared (assistant-requests.ts).
import {
  acceptsScenarios,
  ACTION_USAGES,
  type AssistantMode,
  type AssistantRequestDto,
  assistantChangesText,
  ASSISTANT_MODES,
  canAskAgain,
  canCancel,
  canRephrase,
  DEFAULT_ASSISTANT_MODE,
  enumeration,
  eraseAllConfirmMessage,
  defaultInitiativeSent,
  FREE_QUESTION_MAX_LENGTH,
  FREE_QUESTION_PAGE_COUNT,
  FREE_QUESTION_WARNING_LENGTH,
  type AssistantUsage,
  GHERKIN_REQUIREMENT_COUNT,
  gherkinDraftLanguage,
  isActionUsage,
  isClosedTicketStatus,
  isFinalStatus,
  isOfferedAssistantUsage,
  initiativeIsOptional,
  isPageUsage,
  isRequirementUsage,
  isThoroughAdvised,
  isValidAssistantRequest,
  type Locale,
  type MessageKey,
  type OfferedAssistantUsage,
  PAGE_USAGES,
  type PageRow,
  questionLength,
  queuePositionMessage,
  readsData,
  receivesBabok,
  REQUIREMENT_USAGES,
  type RequirementDto,
  sameGherkinLanguage,
  sortByReference,
  threadRequests,
  type UnfinishedRequestBody,
  isUnread,
  isUnreadTurn,
  themeName,
  type UnreadItem,
  type UnreadAdviceListDto,
  unreadByInitiative,
  unreadCountText,
  unreadDestination,
  USAGES_WITHOUT_ELEMENT,
} from '@app/shared';
import { AlertTriangle, ChevronDown, ChevronRight, Info, RefreshCw, Sparkles, Trash2 } from 'lucide-react';
import { type ReactNode, useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { api, ApiError } from './api';
import { isAssistantInstalled } from './auth';
import {
  type AssistantActionContext,
  type AssistantPageContext,
  type AssistantRequirementContext,
  Dialog,
  type GherkinRequirementOption,
  useDialogs,
} from './dialogs';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { formatDate } from './initiative-sheet';
import type { InitiativeData } from './initiative-tree';
import { RichText } from './rich-text';
import { useScreens } from './screens';
import { useTicketTypes } from './ticket-types';
import { useUnsavedForm } from './unsaved-changes';

/** Intervalle de relecture tant qu'une demande n'est pas terminée. */
export const POLL_MS = 10_000;

/** Relecture du compteur global quand aucune demande n'attend son avis. */
const UNREAD_REFRESH_MS = 60_000;

/** Prévient les écrans qu'une demande vient d'être posée, effacée ou ouverte ; ou un tour de séance. */
const requested = new EventTarget();
const notifyRequested = () => requested.dispatchEvent(new Event('requested'));
export { notifyRequested as notifyAssistantWork };
export function onAssistantWork(listener: () => void): () => void {
  requested.addEventListener('requested', listener);
  return () => requested.removeEventListener('requested', listener);
}

/**
 * Avis choisi dans le menu du compteur (ticket 08) : sa carte s'ouvre dès
 * qu'elle s'affiche, ou tout de suite si elle est déjà à l'écran.
 */
let focusedRequestId: string | null = null;
const focused = new EventTarget();
function focusRequest(id: string) {
  focusedRequestId = id;
  focused.dispatchEvent(new Event('focus'));
}

/**
 * Carte d'une demande, ouverte ou repliée ; l'ouvrir marque son avis comme lu
 * (AS23). Un avis non lu reste replié jusqu'à ce que l'auteur l'ouvre, ou qu'il
 * le choisisse dans le menu du compteur ; un avis qui arrive alors que la carte
 * était ouverte sur la demande en attente la replie.
 */
function useRequestOpening<T extends HTMLElement>(request: AssistantRequestDto, initiallyOpen: boolean) {
  const ref = useRef<T>(null);
  const unread = isUnread(request);
  const [open, setOpenState] = useState(() => focusedRequestId === request.id || (initiallyOpen && !unread));
  // Ouverture voulue par l'auteur depuis l'arrivée de l'avis : elle seule le marque comme lu.
  const [asked, setAsked] = useState(() => focusedRequestId === request.id);
  const [wasUnread, setWasUnread] = useState(unread);
  if (unread !== wasUnread) {
    setWasUnread(unread);
    if (unread) {
      setOpenState(false);
      setAsked(false);
    }
  }
  const setOpen = useCallback((value: boolean) => {
    setOpenState(value);
    if (value) setAsked(true);
  }, []);
  const marking = useRef(false);

  useEffect(() => {
    const onFocus = () => {
      if (focusedRequestId !== request.id) return;
      focusedRequestId = null;
      setOpen(true);
      // Après le défilement de l'écran vers sa fin (fil de l'assistant).
      requestAnimationFrame(() => ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }));
    };
    onFocus();
    focused.addEventListener('focus', onFocus);
    return () => focused.removeEventListener('focus', onFocus);
  }, [request.id, setOpen]);

  useEffect(() => {
    if (!open || !asked || !unread || marking.current) return;
    marking.current = true;
    // Sans réponse, l'avis reste non lu : il sera marqué à la prochaine ouverture.
    api.openAssistantAdvice(request.initiativeId, request.id).then(notifyRequested, () => (marking.current = false));
  }, [open, asked, unread, request.initiativeId, request.id]);

  return { ref, open, setOpen };
}

/**
 * Avis non lus de l'auteur, toutes initiatives confondues (AS23) : relus à chaque
 * demande posée, effacée ou ouverte, souvent tant qu'une demande attend son avis,
 * chaque minute sinon. Null sans assistant installé (AS25) ou tant qu'ils ne sont pas connus.
 */
export function useUnreadAdvice(): UnreadItem[] | null {
  const installed = isAssistantInstalled();
  const [loaded, setLoaded] = useState<UnreadAdviceListDto | null>(null);
  // Sans réponse, le compteur garde ce qu'il montrait.
  const load = useCallback(() => void api.unreadAssistantAdvice().then(setLoaded, () => undefined), []);

  useEffect(() => {
    if (!installed) return;
    load();
    requested.addEventListener('requested', load);
    return () => requested.removeEventListener('requested', load);
  }, [installed, load]);

  const waiting = loaded?.hasUnfinished ?? false;
  useEffect(() => {
    if (!installed) return;
    const timer = setInterval(load, waiting ? POLL_MS : UNREAD_REFRESH_MS);
    return () => clearInterval(timer);
  }, [installed, waiting, load]);

  // Avis et tours de séance prêts (AO40), dans un même compteur.
  return useMemo(() => (installed && loaded ? [...loaded.unread, ...loaded.turns] : null), [installed, loaded]);
}

/** « Avis non lu », sur la carte de la demande (ticket 08). */
function UnreadBadge() {
  const { t } = useI18n();
  return <span className="assistant-unread">{t('assistant.unread')}</span>;
}

/**
 * Compteur global des avis non lus, en haut à droite, à part de la cloche des
 * alertes (AS23 ; ticket 08, complément du 27.11.2026) : il ouvre un menu sans
 * quitter l'écran ; Échap ou un clic à côté le referme. Absent sans assistant installé (AS25).
 */
export function UnreadAdviceButton({ unread }: { unread: UnreadItem[] | null }) {
  const { locale } = useI18n();
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLSpanElement>(null);
  const menuId = useId();

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!anchor.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!unread) return null;
  const label = unreadCountText(locale, unread.length);
  return (
    <span ref={anchor} className="assistant-unread-anchor">
      <button
        type="button"
        className="ghost icon-only alerts-button"
        aria-expanded={open}
        aria-controls={open ? menuId : undefined}
        aria-label={label}
        title={label}
        onClick={() => setOpen((o) => !o)}
      >
        <Sparkles />
        {unread.length > 0 && <span className="alert-badge assistant-badge">{unread.length}</span>}
      </button>
      {open && <UnreadAdviceMenu id={menuId} unread={unread} onClose={() => setOpen(false)} />}
    </span>
  );
}

/**
 * Menu du compteur : les avis non lus regroupés par initiative (code · nom), du
 * plus récent au plus ancien ; un clic change d'initiative si besoin et ouvre la
 * demande là où elle se range (ticket 08, complément du 27.11.2026).
 */
function UnreadAdviceMenu({ id, unread, onClose }: { id: string; unread: UnreadItem[]; onClose: () => void }) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const title = unreadCountText(locale, unread.length);
  const openAdvice = (request: UnreadItem) => {
    onClose();
    // Une fois l'écran quitté seulement : refuser de quitter une saisie non
    // enregistrée n'ouvre rien. Une carte déjà affichée s'ouvre aussitôt, une
    // carte à venir dès qu'elle s'affiche.
    void goTo(unreadDestination(request)).then((left) => {
      if (left && !isUnreadTurn(request)) focusRequest(request.id);
    });
  };
  return (
    <div id={id} className="assistant-unread-menu" role="dialog" aria-label={title}>
      <h2>{title}</h2>
      {unreadByInitiative(unread).map(({ initiative, requests }) => (
        <section key={initiative.id}>
          <h3>
            {initiative.code} · {initiative.name}
          </h3>
          <ul>
            {requests.map((request) => (
              <li key={request.id}>
                <button type="button" className="assistant-unread-line" onClick={() => openAdvice(request)}>
                  <span className="assistant-dot" aria-hidden="true" />
                  <span>
                    <strong>
                      {isUnreadTurn(request) ? (
                        <>
                          {t('questioning.title')} · {themeName(locale, request.theme)}
                        </>
                      ) : (
                        <>
                          {t(`assistant.usage.${request.usage}`)}
                          {request.elementReferences.length > 0 && <> · {enumeration(locale, request.elementReferences)}</>}
                        </>
                      )}
                    </strong>
                    <small className="muted">
                      {request.status === 'failed' && request.failureReason
                        ? t('assistant.unreadFailed', { reason: t(`assistantFailure.${request.failureReason}`) })
                        : t('assistant.unreadReady')}{' '}
                      · {formatDate(locale, request.createdAt)}
                    </small>
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

/**
 * « N avis non lus » de l'initiative affichée, sous le sélecteur d'initiative
 * (AS23) : il mène au fil, qui réunit toutes ses demandes. Rien sans avis non lu.
 */
export function InitiativeUnreadAdvice({ count, onOpen }: { count: number; onOpen: () => void }) {
  const { locale } = useI18n();
  if (count === 0) return null;
  return (
    <button type="button" className="link assistant-initiative-unread" onClick={onOpen}>
      <span className="assistant-dot" aria-hidden="true" />
      {unreadCountText(locale, count)}
    </button>
  );
}

/** Nombre d'avis non lus sur l'entrée « Assistant » de la colonne de gauche (AS23). */
export function UnreadCount({ count }: { count: number }) {
  const { locale } = useI18n();
  if (count === 0) return null;
  return (
    <span className="assistant-count-unread" title={unreadCountText(locale, count)}>
      <span aria-hidden="true">{count}</span>
      <span className="visually-hidden">{unreadCountText(locale, count)}</span>
    </span>
  );
}

/** Mes demandes sur l'initiative, relues tant qu'une demande n'est pas terminée. */
export function useAssistantRequests(initiativeId: string): AssistantRequestDto[] | null {
  // Rangées avec leur initiative : celles d'une autre initiative ne s'affichent pas.
  const [loaded, setLoaded] = useState<{ initiativeId: string; list: AssistantRequestDto[] } | null>(null);
  const installed = isAssistantInstalled();
  const requests = loaded?.initiativeId === initiativeId ? loaded.list : null;

  const load = useCallback(() => {
    api.listAssistantRequests(initiativeId).then(
      (list) => setLoaded({ initiativeId, list }),
      () => setLoaded({ initiativeId, list: [] }),
    );
  }, [initiativeId]);

  useEffect(() => {
    if (!installed) return;
    load();
    requested.addEventListener('requested', load);
    return () => requested.removeEventListener('requested', load);
  }, [installed, load]);

  const unfinished = requests?.some((r) => !isFinalStatus(r.status)) ?? false;
  useEffect(() => {
    if (!unfinished) return;
    const timer = setInterval(load, POLL_MS);
    return () => clearInterval(timer);
  }, [unfinished, load]);

  return installed ? requests : null;
}

/**
 * Bouton de l'en-tête de l'écran de données (AS22) : initiative et tableau de
 * bord ; page, avec `onPage` ; ticket Action non fermé, avec `onAction` ;
 * exigence de solution fonctionnelle, avec `onRequirement`. Depuis l'initiative,
 * `pages` : celles à joindre à une question libre (AS42).
 */
export function AskAssistantButton({
  initiativeId,
  onPage,
  onAction,
  onRequirement,
  pages,
}: {
  initiativeId: string;
  onPage?: AssistantPageContext;
  onAction?: AssistantActionContext;
  onRequirement?: AssistantRequirementContext;
  pages?: readonly PageRow[];
}) {
  const { t } = useI18n();
  const { open } = useDialogs();
  if (!isAssistantInstalled()) return null;
  return (
    <button
      type="button"
      onClick={() =>
        open({
          kind: 'askAssistant',
          initiativeId,
          ...(onPage && { onPage }),
          ...(onAction && { onAction }),
          ...(onRequirement && { onRequirement }),
          ...(pages && { pages }),
        })
      }
    >
      <Sparkles aria-hidden="true" />
      {t('assistant.ask')}
    </button>
  );
}

/** Partie commune, transmise à tous les usages qui lisent l'initiative (ticket 08). */
const SENT_COMMON: readonly MessageKey[] = [
  'assistant.sent.sheet',
  'assistant.sent.analysis',
  'assistant.sent.tickets',
  'assistant.sent.suggested',
  'assistant.sent.pageList',
  'assistant.sent.facts',
];
const NOT_SENT_COMMON: readonly MessageKey[] = [
  'assistant.notSent.comments',
  'assistant.notSent.history',
  'assistant.notSent.attachments',
  'assistant.notSent.closedDescriptions',
  'assistant.notSent.previousAdvice',
];

/**
 * Lignes « Transmis à l'assistant » et « Non transmis » de l'usage (ticket 08) :
 * la ligne propre à l'usage, nommant les pages choisies par leur référence, puis
 * la partie commune.
 */
function transmittedLines(
  usage: AssistantUsage,
  references: readonly string[],
  initiativeSent: boolean,
  t: (key: MessageKey, params?: Record<string, string>) => string,
  locale: Locale,
): { sent: string[]; notSent: string[] } {
  const pages = references.join(` ${t('assistant.and')} `);
  const own: string[] = [];
  // Question libre (AS42) : une ligne par page jointe, puis l'initiative si elle est jointe.
  if (usage === 'free_question') {
    const attached = references.map((reference) => t('assistant.sent.review_page', { pages: reference }));
    const notSentCommon = NOT_SENT_COMMON.map((key) => t(key));
    const pageContents = t(references.length > 0 ? 'assistant.notSent.otherPageContents' : 'assistant.notSent.pageContents');
    return initiativeSent
      ? { sent: [...attached, ...SENT_COMMON.map((key) => t(key))], notSent: [pageContents, ...notSentCommon] }
      : { sent: attached, notSent: [t('assistant.notSent.initiative'), pageContents, ...notSentCommon] };
  }
  if (usage === 'review_page') own.push(t('assistant.sent.review_page', { pages }));
  // Texte validé de la maquette, le même pour une ou deux pages (ticket 08).
  else if (usage === 'check_traceability') own.push(t('assistant.sent.check_traceability', { pages }));
  // Sans l'initiative (AS41, ticket 22) : la partie commune passe dans « Non transmis ».
  if (!initiativeSent && initiativeIsOptional(usage)) {
    const linked = usage === 'check_traceability';
    return {
      sent: [...own, ...(linked ? [t('assistant.sent.linkedElements')] : [])],
      notSent: [
        t(linked ? 'assistant.notSent.restOfInitiative' : 'assistant.notSent.initiative'),
        t('assistant.notSent.otherPageContents'),
        ...NOT_SENT_COMMON.map((key) => t(key)),
      ],
    };
  }
  // Préparer un atelier : l'action, puis la ligne BABOK (ticket 08).
  else if (isActionUsage(usage)) own.push(t('assistant.sent.prepare_workshop', { action: references[0] ?? '' }));
  // Brouillon Gherkin : « Pour EX-004 : … », une ou plusieurs exigences (ticket 08).
  else if (isRequirementUsage(usage)) own.push(t('assistant.sent.draft_gherkin', { requirements: enumeration(locale, references) }));
  if (receivesBabok(usage)) own.push(t('assistant.sent.babokTasks'));
  return {
    sent: [...own, ...SENT_COMMON.map((key) => t(key))],
    notSent: [
      t(isPageUsage(usage) ? 'assistant.notSent.otherPageContents' : 'assistant.notSent.pageContents'),
      ...NOT_SENT_COMMON.map((key) => t(key)),
    ],
  };
}

/**
 * Encadré « Ce qui sera transmis » (avant l'envoi) ou rubrique « Données lues »
 * (dans l'avis), propres à l'usage (ticket 07, point 11). La question libre sans
 * rien de joint n'en reçoit aucune : son avertissement en tient lieu (ticket 08, AS42).
 */
function Transmitted({
  title,
  initiallyOpen,
  usage,
  references,
  initiativeSent,
}: {
  title: MessageKey;
  initiallyOpen: boolean;
  usage: AssistantUsage;
  /** Références de l'élément choisi (pages, action ou exigences), dans l'ordre de la demande. */
  references: readonly string[];
  /** « Transmettre l'initiative » (AS41). */
  initiativeSent: boolean;
}) {
  const { t, locale } = useI18n();
  const [open, setOpen] = useState(initiallyOpen);
  const { sent, notSent } = transmittedLines(usage, references, initiativeSent, t, locale);
  return (
    <section className="assistant-transmitted">
      <button type="button" className="link assistant-disclosure" aria-expanded={open} onClick={() => setOpen((o) => !o)}>
        {open ? <ChevronDown aria-hidden="true" /> : <ChevronRight aria-hidden="true" />}
        {t(title)}
      </button>
      {open && (
        <div className="assistant-transmitted-cols">
          <div>
            <h4>{t('assistant.sentTitle')}</h4>
            <ul>
              {sent.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
          <div>
            <h4>{t('assistant.notSentTitle')}</h4>
            <ul>
              {notSent.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Fenêtre de la demande (AS12, AS22) : usage, élément, mode, question libre,
 * encadré, envoi, puis position dans la file. Depuis l'initiative, les usages
 * sans élément ; depuis une page (`onPage`), les usages sur une page, la page
 * déjà choisie et une seconde à ajouter pour la traçabilité ; depuis une action
 * (`onAction`), Préparer un atelier, seul usage, l'action déjà choisie ; depuis
 * une exigence (`onRequirement`), le brouillon Gherkin, seul usage, l'exigence
 * déjà choisie et deux autres à ajouter, de même langue (ticket 08, AS29b).
 */
export function AskAssistantDialog({ onClose, ...form }: AskAssistantFormProps & { onClose: () => void }) {
  const { t } = useI18n();
  const [sent, setSent] = useState<AssistantRequestDto | null>(null);
  return (
    <Dialog title={t('assistant.ask')} onClose={onClose}>
      {sent ? (
        <div className="assistant-sent">
          <RequestProgress request={sent} />
        </div>
      ) : (
        <AskAssistantForm {...form} onSent={setSent} autofocus />
      )}
    </Dialog>
  );
}

/** Usages proposés depuis une page : ceux sur une page, puis la question libre, la page déjà jointe (AS42). */
const USAGES_ON_PAGE = [...PAGE_USAGES, 'free_question'] as const satisfies readonly OfferedAssistantUsage[];

interface AskAssistantFormProps {
  initiativeId: string;
  onPage?: AssistantPageContext | undefined;
  onAction?: AssistantActionContext | undefined;
  onRequirement?: AssistantRequirementContext | undefined;
  /** Pages de l'initiative, à joindre à une question libre posée hors d'une page (AS42). */
  pages?: readonly PageRow[] | undefined;
  /** Pages jointes à une question libre, reprises par « Reposer » (AS42). */
  initialAttachedPageIds?: readonly string[] | undefined;
  /**
   * Usage, mode, question, seconde page et autres exigences repris par « Reposer
   * la question » ou « Reposer en précisant », modifiables avant l'envoi (AS7, AS12).
   */
  initialUsage?: OfferedAssistantUsage | null | undefined;
  initialMode?: AssistantMode | undefined;
  initialQuestion?: string | undefined;
  initialSecondPageId?: string | undefined;
  initialOtherRequirementIds?: readonly string[] | undefined;
  /**
   * « Transmettre l'initiative », repris par « Reposer » (AS41) ; sinon cochée,
   * sauf pour la question libre (AS42).
   */
  initialInitiativeSent?: boolean | undefined;
}

/**
 * Formulaire de la demande, dans la fenêtre ou en bas du fil de l'assistant
 * (AS22) : sans élément, il ne propose que les usages sans élément ; dans le fil
 * (`inThread`), la question libre n'a pas de choix de pages (AS42).
 */
function AskAssistantForm({
  initiativeId,
  onPage,
  onAction,
  onRequirement,
  pages = [],
  initialAttachedPageIds,
  initialUsage = null,
  initialMode = DEFAULT_ASSISTANT_MODE,
  initialQuestion = '',
  initialSecondPageId = '',
  initialOtherRequirementIds = [],
  initialInitiativeSent,
  onSent,
  autofocus = false,
  inThread = false,
}: AskAssistantFormProps & {
  onSent: (request: AssistantRequestDto) => void;
  /** Focus sur la question libre à l'ouverture : dans la fenêtre seulement. */
  autofocus?: boolean;
  /** Saisie en bas du fil de l'assistant (AS22). */
  inThread?: boolean;
}) {
  const { t, locale } = useI18n();
  const usages: readonly OfferedAssistantUsage[] = onRequirement
    ? REQUIREMENT_USAGES
    : onAction
      ? ACTION_USAGES
      : onPage
        ? USAGES_ON_PAGE
        : USAGES_WITHOUT_ELEMENT;
  // Aucun usage choisi d'avance : le BA choisit parmi ceux de l'élément ; un usage
  // seul est déjà choisi, sans liste (« usage, s'il y en a plusieurs », ticket 08).
  const single = usages.length === 1 ? usages[0]! : null;
  const [usage, setUsage] = useState<OfferedAssistantUsage | null>(initialUsage ?? single);
  const [mode, setMode] = useState<AssistantMode>(initialMode);
  const [question, setQuestion] = useState(initialQuestion);
  const [secondPageId, setSecondPageId] = useState(initialSecondPageId);
  // Sans mémoire d'une demande à l'autre (AS41) : cochée, sauf pour la question
  // libre, décochée (AS42) ; le choix suit l'usage tant que l'auteur n'y a pas touché.
  const [initiativeChoice, setInitiativeSent] = useState<boolean | undefined>(initialInitiativeSent);
  const initiativeSent = initiativeChoice ?? (usage ? defaultInitiativeSent(usage) : true);
  // Pages jointes à une question libre, deux au plus (AS42) ; « » : aucune. Depuis
  // une page, celle-ci est déjà jointe, en premier.
  const [attachedPageIds, setAttachedPageIds] = useState<string[]>(() => {
    const initial = initialAttachedPageIds ?? (onPage ? [onPage.page.id] : []);
    return Array.from({ length: FREE_QUESTION_PAGE_COUNT.max }, (_, i) => initial[i] ?? '');
  });
  const pagesToAttach = onPage?.pages ?? pages;
  // Deux exigences au plus à ajouter à celle d'origine (AS10) ; « » : aucune.
  const [otherRequirementIds, setOtherRequirementIds] = useState<string[]>(() =>
    Array.from({ length: GHERKIN_REQUIREMENT_COUNT.max - 1 }, (_, i) => initialOtherRequirementIds[i] ?? ''),
  );
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  // Le fil et une fenêtre ouverte par-dessus ont chacun leurs boutons radio.
  const formId = useId();
  const submit = useUnsavedForm({ usage, mode, question, secondPageId, otherRequirementIds, initiativeSent, attachedPageIds }, send);
  // Pages choisies : la page d'origine en premier, où l'avis se rangera (décision du 26.11.2026).
  const chosenPages =
    onPage && usage && isPageUsage(usage)
      ? [onPage.page, ...(usage === 'check_traceability' ? onPage.pages.filter((p) => p.id === secondPageId) : [])]
      : [];
  const chosenAction = onAction && usage && isActionUsage(usage) ? onAction.action : null;
  // Exigences choisies : celle d'origine en premier, où l'avis se rangera (décision du 26.11.2026).
  const chosenRequirements =
    onRequirement && usage && isRequirementUsage(usage)
      ? [
          onRequirement.requirement,
          ...otherRequirementIds.flatMap((id) => onRequirement.requirements.filter((r) => id && r.id === id)),
        ]
      : [];
  // Pages jointes à une question libre, sans doublon, hors du fil (AS42). Depuis
  // une page restée jointe, celle-ci passe en premier : la demande s'y rangera.
  const attachedIds = [...new Set(attachedPageIds.filter(Boolean))];
  const placedOnPage = onPage != null && attachedIds.includes(onPage.page.id);
  const attachedPages =
    usage === 'free_question' && !inThread
      ? (placedOnPage ? [onPage.page.id, ...attachedIds.filter((id) => id !== onPage.page.id)] : attachedIds).flatMap((id) =>
          pagesToAttach.filter((p) => p.id === id),
        )
      : [];
  const chosen =
    chosenAction ? [chosenAction]
    : chosenRequirements.length > 0 ? chosenRequirements
    : attachedPages.length > 0 ? attachedPages
    : chosenPages;
  // La question n'accompagne que la question libre ; les règles de création décident de l'envoi (AS10, AS11).
  const input = usage && {
    usage,
    mode,
    locale,
    ...(usage === 'free_question' && { question }),
    ...(chosen.length > 0 && { elementIds: chosen.map((e) => e.id) }),
    // Relire une page, la traçabilité et la question libre : au choix de l'auteur (AS41, AS42).
    ...(initiativeIsOptional(usage) && { initiativeSent }),
    ...(usage === 'free_question' && placedOnPage && { placedOnPage }),
  };
  // Ce que la demande lira : la question libre sans rien de joint ne lit rien (AS11).
  const readsSomething = usage != null && readsData({ usage, elementIds: chosen.map((e) => e.id), initiativeSent });
  // Brouillon Gherkin : une seule langue (AS29b).
  const ready =
    input != null &&
    isValidAssistantRequest(input) &&
    (chosenRequirements.length === 0 || sameGherkinLanguage(chosenRequirements, locale));

  async function send(): Promise<boolean> {
    if (!input || !ready) return false;
    setSending(true);
    setError(null);
    try {
      onSent(await api.createAssistantRequest(initiativeId, input));
      requested.dispatchEvent(new Event('requested'));
      return true;
    } catch (e) {
      setError(refusalError(e, t, dataTooLargeKey(usage, initiativeSent, attachedPages.length > 0)));
      return false;
    } finally {
      setSending(false);
    }
  }

  return (
    <form className="assistant-form" onSubmit={submit}>
      {single ? (
        <p className="assistant-single-usage">
          <strong>{t(`assistant.usage.${single}`)}</strong>
          <small>{t(`assistant.usageHint.${single}`)}</small>
        </p>
      ) : (
        <fieldset className="assistant-choices assistant-usages">
          <legend>{t('assistant.usageQuestion')}</legend>
          {usages.map((u) => (
            <label key={u} className={usage === u ? 'is-checked' : ''}>
              <input type="radio" name={`assistant-usage-${formId}`} checked={usage === u} onChange={() => setUsage(u)} />
              <span>
                <strong>{t(`assistant.usage.${u}`)}</strong>
                <small>{t(`assistant.usageHint.${u}`)}</small>
              </span>
            </label>
          ))}
        </fieldset>
      )}
      {usage === 'free_question' && (
        <FreeQuestion
          question={question}
          onChange={setQuestion}
          autofocus={autofocus}
          counterId={`assistant-question-counter-${formId}`}
          // L'avertissement « l'assistant ne lit pas votre initiative » ne vaut que sans rien de joint.
          warning={!readsSomething}
        />
      )}
      {onPage && usage && isPageUsage(usage) && (
        <PageChoice usage={usage} onPage={onPage} secondPageId={secondPageId} onSecondPage={setSecondPageId} />
      )}
      {usage === 'free_question' && !inThread && pagesToAttach.length > 0 && (
        <AttachedPagesChoice pages={pagesToAttach} ids={attachedPageIds} onIds={setAttachedPageIds} />
      )}
      {usage && initiativeIsOptional(usage) && (
        <div className="assistant-initiative-sent">
          <label className="checkbox">
            <input type="checkbox" checked={initiativeSent} onChange={(e) => setInitiativeSent(e.target.checked)} />
            {t('assistant.initiativeSent')}
          </label>
          <small>{t(usage === 'free_question' && inThread ? 'assistant.initiativeSentHint.free_question_thread' : `assistant.initiativeSentHint.${usage}`)}</small>
        </div>
      )}
      {chosenAction && (
        <fieldset className="assistant-choices assistant-pages">
          <legend>{t('assistant.pick.prepare_workshop')}</legend>
          <p>
            {chosenAction.reference} · {chosenAction.title}
          </p>
        </fieldset>
      )}
      {onRequirement && usage && isRequirementUsage(usage) && (
        <RequirementChoice onRequirement={onRequirement} otherIds={otherRequirementIds} onOtherIds={setOtherRequirementIds} />
      )}
      <fieldset className="assistant-choices assistant-modes">
        <legend>{t('assistant.modeQuestion')}</legend>
        {ASSISTANT_MODES.map((m) => (
          <label key={m} className={mode === m ? 'is-checked' : ''}>
            <input type="radio" name={`assistant-mode-${formId}`} checked={mode === m} onChange={() => setMode(m)} />
            <span>
              <strong>{t(`assistant.mode.${m}`)}</strong>
              <small>
                {t(`assistant.modeHint.${m}`)}
                {m === 'thorough' && usage && isThoroughAdvised(usage) && ` ${t('assistant.modeAdvised')}`}
              </small>
            </span>
          </label>
        ))}
      </fieldset>
      {mode === 'thorough' && (
        <p className="assistant-warning">
          <AlertTriangle aria-hidden="true" />
          {t('assistant.thoroughWarning')}
        </p>
      )}
      {usage && readsSomething && (
        <Transmitted
          title="assistant.transmitted"
          initiallyOpen={false}
          usage={usage}
          references={chosen.map((e) => e.reference)}
          initiativeSent={initiativeSent}
        />
      )}
      <ErrorMessage error={error} />
      <div className="section-buttons">
        <button type="submit" className="primary" disabled={sending || !ready}>
          <Sparkles aria-hidden="true" />
          {t('assistant.send')}
        </button>
      </div>
    </form>
  );
}

/**
 * Pages choisies (AS10, ticket 08) : la page d'où part la demande, déjà choisie ;
 * pour la traçabilité, une seconde page facultative parmi les autres pages.
 */
function PageChoice({
  usage,
  onPage,
  secondPageId,
  onSecondPage,
}: {
  usage: (typeof PAGE_USAGES)[number];
  onPage: AssistantPageContext;
  secondPageId: string;
  onSecondPage: (id: string) => void;
}) {
  const { t } = useI18n();
  const others = sortByReference(onPage.pages.filter((p) => p.id !== onPage.page.id));
  const label = (p: { reference: string; title: string }) => `${p.reference} · ${p.title}`;
  return (
    <fieldset className="assistant-choices assistant-pages">
      <legend>{t(`assistant.pick.${usage}`)}</legend>
      <p>{label(onPage.page)}</p>
      {usage === 'check_traceability' && others.length > 0 && (
        <select aria-label={t('assistant.pick.addOptional')} value={secondPageId} onChange={(e) => onSecondPage(e.target.value)}>
          <option value="">{t('assistant.pick.addOptional')}</option>
          {others.map((p) => (
            <option key={p.id} value={p.id}>
              {label(p)}
            </option>
          ))}
        </select>
      )}
    </fieldset>
  );
}

/**
 * Exigences du brouillon Gherkin (AS10, AS29b, ticket 08) : celle d'où part la
 * demande, déjà choisie ; deux autres facultatives parmi les exigences de
 * solution fonctionnelles de l'initiative. Celles d'une autre langue que la
 * première sont grisées, avec la ligne qui l'explique.
 */
function RequirementChoice({
  onRequirement,
  otherIds,
  onOtherIds,
}: {
  onRequirement: AssistantRequirementContext;
  otherIds: readonly string[];
  onOtherIds: (ids: string[]) => void;
}) {
  const { t, locale } = useI18n();
  const first = onRequirement.requirement;
  const language = gherkinDraftLanguage(first.featureLanguage, locale);
  const others = sortByReference(onRequirement.requirements.filter((r) => r.id !== first.id));
  const otherLanguage = (r: GherkinRequirementOption) => !sameGherkinLanguage([first, r], locale);
  const label = (r: { reference: string; title: string }) => `${r.reference} · ${r.title}`;
  return (
    <fieldset className="assistant-choices assistant-pages">
      <legend>{t('assistant.pick.draft_gherkin')}</legend>
      <p>{label(first)}</p>
      {others.length > 0 &&
        otherIds.map((id, index) => (
          <select
            key={index}
            aria-label={t('assistant.pick.addOptional')}
            value={id}
            onChange={(e) => onOtherIds(otherIds.map((other, i) => (i === index ? e.target.value : other)))}
          >
            <option value="">{t('assistant.pick.addOptional')}</option>
            {others.map((r) => (
              <option
                key={r.id}
                value={r.id}
                // Autre langue, ou déjà choisie dans l'autre liste.
                disabled={otherLanguage(r) || otherIds.some((o, i) => i !== index && o === r.id)}
              >
                {label(r)}
              </option>
            ))}
          </select>
        ))}
      {others.some(otherLanguage) && (
        <small className="muted">
          {t('assistant.pick.otherLanguage', { language: t(`gherkinLanguage.${language}`), reference: first.reference })}
        </small>
      )}
    </fieldset>
  );
}

/**
 * Pages jointes à une question libre (AS42, ticket 23) : deux listes facultatives
 * parmi les pages de l'initiative, la page d'origine déjà choisie depuis une page.
 */
function AttachedPagesChoice({
  pages,
  ids,
  onIds,
}: {
  pages: readonly PageRow[];
  ids: readonly string[];
  onIds: (ids: string[]) => void;
}) {
  const { t } = useI18n();
  const sorted = sortByReference([...pages]);
  const label = (p: { reference: string; title: string }) => `${p.reference} · ${p.title}`;
  return (
    <fieldset className="assistant-choices assistant-pages">
      <legend>{t('assistant.pick.free_question')}</legend>
      {ids.map((id, index) => (
        <select
          key={index}
          aria-label={t('assistant.pick.addOptional')}
          value={id}
          onChange={(e) => onIds(ids.map((other, i) => (i === index ? e.target.value : other)))}
        >
          <option value="">{t('assistant.pick.addOptional')}</option>
          {sorted.map((p) => (
            // Déjà choisie dans l'autre liste.
            <option key={p.id} value={p.id} disabled={ids.some((o, i) => i !== index && o === p.id)}>
              {label(p)}
            </option>
          ))}
        </select>
      ))}
    </fieldset>
  );
}

/**
 * Question libre (AS10, AS11, ticket 08) : avertissement, sans rien de joint
 * seulement (AS42), texte, compteur rouge au-delà de 1 900 caractères.
 */
function FreeQuestion({
  question,
  onChange,
  autofocus,
  counterId,
  warning,
}: {
  question: string;
  onChange: (question: string) => void;
  autofocus: boolean;
  counterId: string;
  warning: boolean;
}) {
  const { t, locale } = useI18n();
  const length = questionLength(question);
  const formatCount = (value: number) => new Intl.NumberFormat(intlLocale(locale)).format(value);
  return (
    <div className="assistant-question">
      {warning && (
        <p className="assistant-warning">
          <Info aria-hidden="true" />
          {t('assistant.freeWarning')}
        </p>
      )}
      <textarea
        rows={5}
        // Compte en unités UTF-16, jamais moins que le compte en caractères : la limite tient.
        maxLength={FREE_QUESTION_MAX_LENGTH}
        aria-label={t('assistant.usage.free_question')}
        aria-describedby={counterId}
        placeholder={t('assistant.freePlaceholder')}
        value={question}
        onChange={(e) => onChange(e.target.value)}
        data-autofocus={autofocus || undefined}
      />
      <small
        id={counterId}
        className={`assistant-counter${length > FREE_QUESTION_WARNING_LENGTH ? ' is-near' : ''}`}
      >
        {t('assistant.freeCounter', { n: formatCount(length), max: formatCount(FREE_QUESTION_MAX_LENGTH) })}
      </small>
    </div>
  );
}

/**
 * Message du plafond dépassé propre à la demande (AS20) ; null : le message
 * habituel. Relire une page et la traçabilité, initiative transmise : ne pas la
 * transmettre (AS41). Question libre : seulement les conseils utiles, sur les
 * pages jointes et sur l'initiative jointe (AS42).
 */
function dataTooLargeKey(usage: AssistantUsage | null, initiativeSent: boolean, withPages: boolean): MessageKey | null {
  if (usage === 'free_question') {
    if (withPages && initiativeSent) return 'assistant.refusal.dataTooLargeFree';
    if (withPages) return 'assistant.refusal.dataTooLargeFreePages';
    return initiativeSent ? 'assistant.refusal.dataTooLargeFreeInitiative' : null;
  }
  return usage != null && initiativeIsOptional(usage) && initiativeSent ? 'assistant.refusal.dataTooLargeWithInitiative' : null;
}

/** Refus de l'envoi ; « demande non terminée » nomme la demande qui attend (AS3, ticket 08). */
export function refusalError(
  error: unknown,
  t: (key: MessageKey, params?: Record<string, string | number>) => string,
  /** Message du plafond propre à la demande (dataTooLargeKey). */
  dataTooLarge: MessageKey | null,
): UiError {
  if (error instanceof ApiError && error.refusal === 'dataTooLarge' && dataTooLarge) return { key: dataTooLarge };
  if (error instanceof ApiError && error.refusal === 'unfinished') {
    const body = error.body as UnfinishedRequestBody;
    return {
      key: 'assistant.refusal.unfinished',
      params: { usage: t(`assistant.usage.${body.usage}`), status: t(`assistantStatus.${body.status}`).toLowerCase() },
    };
  }
  return toUiError(error);
}

/** Région des formats de nombres et de dates : suisse en français, britannique en anglais. */
const intlLocale = (locale: Locale) => (locale === 'fr' ? 'fr-CH' : 'en-GB');

/** Date et heure de lecture : 26.11.2026 à 14:32 (ticket 08). */
function readAtText(locale: Locale, iso: string, t: (key: MessageKey, params?: Record<string, string>) => string) {
  const at = new Date(iso);
  const date = new Intl.DateTimeFormat(intlLocale(locale), {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(at);
  const time = new Intl.DateTimeFormat(intlLocale(locale), { hour: '2-digit', minute: '2-digit' }).format(at);
  return t('assistant.readAt', { date, time });
}

const STATUS_TONE = {
  pending: 'neutral',
  running: 'progress',
  answered: 'positive',
  failed: 'negative',
  cancelled: 'muted',
} as const;

/**
 * Onglet « Assistant » de l'initiative ou d'une page (AS22) : mes demandes
 * rangées sur l'élément (requestsOnInitiative, requestsOnPage), en cartes repliables.
 */
export function AssistantRequests({
  requests,
  onPage,
  onAction,
  onRequirement,
  pages,
}: {
  requests: AssistantRequestDto[] | null;
  /** Onglet de l'initiative : ses pages, pour « Reposer » une question libre avec pages jointes (AS42). */
  pages?: readonly PageRow[];
  /** Onglet d'une page : « Reposer la question » repart d'elle. */
  onPage?: AssistantPageContext;
  /** Onglet d'une action encore non fermée : « Reposer la question » repart d'elle ; absent sinon. */
  onAction?: AssistantActionContext | undefined;
  /** Onglet d'une exigence encore de solution fonctionnelle : « Reposer la question » repart d'elle ; absent sinon. */
  onRequirement?: AssistantRequirementContext | undefined;
}) {
  const { t } = useI18n();
  if (!requests) return <p>{t('common.loading')}</p>;
  return (
    <div className="assistant-requests">
      <p className="muted">{t('assistant.privacy')}</p>
      {requests.length === 0 ? (
        <p>{t('assistant.empty')}</p>
      ) : (
        requests.map((request, index) => (
          <RequestCard
            key={request.id}
            request={request}
            initiallyOpen={index === 0}
            contexts={{ onPage, onAction, onRequirement, pages }}
          />
        ))
      )}
    </div>
  );
}

/**
 * Éléments d'où « Reposer la question » et « Reposer en précisant » repartent
 * (AS7, AS12) : la page, l'action encore non fermée ou l'exigence encore de
 * solution fonctionnelle ; absents si l'élément n'est plus proposé.
 */
export interface AskAgainContexts {
  onPage?: AssistantPageContext | undefined;
  onAction?: AssistantActionContext | undefined;
  onRequirement?: AssistantRequirementContext | undefined;
  /** Pages de l'initiative, pour reprendre celles jointes à une question libre (AS42). */
  pages?: readonly PageRow[] | undefined;
}

function RequestCard({
  request,
  initiallyOpen,
  contexts,
}: {
  request: AssistantRequestDto;
  initiallyOpen: boolean;
  contexts: AskAgainContexts;
}) {
  const { t, locale } = useI18n();
  const { ref, open, setOpen } = useRequestOpening<HTMLDetailsElement>(request, initiallyOpen);
  return (
    <details
      ref={ref}
      className={`assistant-request${isUnread(request) ? ' is-unread' : ''}`}
      open={open}
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>
        <strong>{t(`assistant.usage.${request.usage}`)}</strong>
        <span className={`badge status tone-${STATUS_TONE[request.status]}`}>{t(`assistantStatus.${request.status}`)}</span>
        {isUnread(request) && <UnreadBadge />}
        <small className="muted">{formatDate(locale, request.createdAt)}</small>
      </summary>
      <div className="assistant-request-body">
        {request.question && <blockquote className="assistant-question-text">{request.question}</blockquote>}
        {(isPageUsage(request.usage) || isRequirementUsage(request.usage)) && (
          <p className="muted">
            {t('assistant.chosenPages', {
              label: t(`assistant.pick.${request.usage}`),
              pages: request.elementReferences.join(` ${t('assistant.and')} `),
            })}
          </p>
        )}
        {/* Pages jointes à une question libre (AS42). */}
        {request.usage === 'free_question' && request.elementReferences.length > 0 && (
          <p className="muted">
            {t('assistant.chosenPages', {
              label: t('assistant.attachedPages'),
              pages: request.elementReferences.join(` ${t('assistant.and')} `),
            })}
          </p>
        )}
        <RequestOutcome request={request} contexts={contexts} />
      </div>
    </details>
  );
}

/**
 * Suite d'une demande, sous la demande elle-même : où elle en est ou son avis,
 * puis « Annuler la demande », « Reposer la question » ou « Reposer en
 * précisant », et « Effacer » (AS6, AS7, AS9, AS12, ticket 08).
 */
function RequestOutcome({ request, contexts }: { request: AssistantRequestDto; contexts: AskAgainContexts }) {
  // Sur une page supprimée, une action fermée ou une exigence qui n'est plus de
  // solution fonctionnelle depuis, plus de nouvelle demande (AS22). Une question
  // libre reste toujours reposable, même si une page jointe a disparu (AS42).
  const reusable =
    isOfferedAssistantUsage(request.usage) &&
    (!isPageUsage(request.usage) || contexts.onPage) &&
    (!isActionUsage(request.usage) || contexts.onAction) &&
    (!isRequirementUsage(request.usage) || contexts.onRequirement);
  const again = canAskAgain(request.status) ? 'assistant.askAgain' : canRephrase(request.status) ? 'assistant.rephrase' : null;
  return (
    <>
      <RequestProgress request={request} />
      {request.status === 'answered' && request.advice && <AdviceCard request={request} advice={request.advice} />}
      <div className="section-buttons">
        {canCancel(request.status) && <CancelRequest request={request} />}
        {again && reusable && <AskAgain request={request} label={again} contexts={contexts} />}
        <EraseRequest request={request} />
      </div>
    </>
  );
}

/**
 * Bouton et sa confirmation en ligne (ticket 08) ; l'erreur s'affiche sous la
 * rangée de boutons.
 */
export function ConfirmedButton({
  id,
  label,
  icon,
  question,
  onConfirm,
}: {
  id: string;
  label: string;
  icon?: ReactNode;
  question: string;
  onConfirm: () => Promise<void>;
}) {
  const { t } = useI18n();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const confirmId = `assistant-confirm-${id}`;

  async function confirm() {
    try {
      await onConfirm();
    } catch (e) {
      setConfirming(false);
      setError(toUiError(e));
    }
  }

  return (
    <>
      {confirming ? (
        <div role="alertdialog" aria-labelledby={confirmId} className="confirm">
          <p id={confirmId}>{question}</p>
          <button type="button" autoFocus onClick={() => setConfirming(false)}>
            {t('common.no')}
          </button>{' '}
          <button type="button" className="danger" onClick={() => void confirm()}>
            {t('common.yes')}
          </button>
        </div>
      ) : (
        <button type="button" onClick={() => setConfirming(true)}>
          {icon}
          {label}
        </button>
      )}
      <ErrorMessage error={error} />
    </>
  );
}

/** « Annuler la demande », après confirmation (AS6, ticket 08). */
function CancelRequest({ request }: { request: AssistantRequestDto }) {
  const { t } = useI18n();
  return (
    <ConfirmedButton
      id={`cancel-${request.id}`}
      label={t('assistant.cancel')}
      question={t('assistant.cancelConfirm')}
      onConfirm={async () => {
        await api.cancelAssistantRequest(request.initiativeId, request.id);
        requested.dispatchEvent(new Event('requested'));
      }}
    />
  );
}

/**
 * « Effacer », après confirmation : la demande et son avis, définitivement ; une
 * demande non terminée est d'abord annulée par l'API (AS9, ticket 08).
 */
function EraseRequest({ request }: { request: AssistantRequestDto }) {
  const { t } = useI18n();
  return (
    <ConfirmedButton
      id={`erase-${request.id}`}
      label={t('assistant.erase')}
      icon={<Trash2 aria-hidden="true" />}
      question={t('assistant.eraseConfirm')}
      onConfirm={async () => {
        await api.eraseAssistantRequest(request.initiativeId, request.id);
        requested.dispatchEvent(new Event('requested'));
      }}
    />
  );
}

/**
 * « Effacer toutes mes demandes de cette initiative », après confirmation, avec
 * leur nombre (AS9, ticket 08) ; absent sans demande.
 */
function EraseAllRequests({ initiativeId, count }: { initiativeId: string; count: number }) {
  const { t, locale } = useI18n();
  if (count === 0) return null;
  return (
    <ConfirmedButton
      id={`erase-all-${initiativeId}`}
      label={t('assistant.eraseAll')}
      icon={<Trash2 aria-hidden="true" />}
      question={eraseAllConfirmMessage(locale, count)}
      onConfirm={async () => {
        await api.eraseAllAssistantRequests(initiativeId);
        requested.dispatchEvent(new Event('requested'));
      }}
    />
  );
}

/**
 * « Reposer la question » (demande Échouée) ou « Reposer en précisant » (avis) :
 * une nouvelle demande, même usage, mode, question et seconde page ou autres
 * exigences, modifiables (AS7, AS12). Une seconde page ou une exigence supprimée
 * depuis, ou qui n'est plus proposée, n'est pas reprise.
 */
function AskAgain({
  request,
  label,
  contexts: { onPage, onAction, onRequirement, pages },
}: {
  request: AssistantRequestDto;
  label: 'assistant.askAgain' | 'assistant.rephrase';
  contexts: AskAgainContexts;
}) {
  const { t } = useI18n();
  const { open } = useDialogs();
  const free = request.usage === 'free_question';
  const secondPageId = free ? undefined : request.elementIds[1];
  const otherRequirementIds = onRequirement
    ? request.elementIds.slice(1).filter((id) => onRequirement.requirements.some((r) => r.id === id))
    : [];
  // Question libre : les pages jointes encore présentes, la page disparue n'est plus pré-choisie (AS42).
  const knownPages = onPage?.pages ?? pages ?? [];
  const attachedPageIds = free ? request.elementIds.filter((id) => knownPages.some((p) => p.id === id)) : [];
  // Toujours en fenêtre, même depuis le fil : la saisie en cours en bas du fil reste intacte.
  const again = () =>
    open({
      kind: 'askAssistant',
      initiativeId: request.initiativeId,
      ...(onPage && { onPage }),
      ...(onAction && { onAction }),
      ...(onRequirement && { onRequirement, otherRequirementIds }),
      ...(pages && { pages }),
      ...(free && { attachedPageIds }),
      ...(isOfferedAssistantUsage(request.usage) && { usage: request.usage }),
      mode: request.mode,
      // Choix repris, modifiable (AS41).
      initiativeSent: request.initiativeSent,
      ...(request.question != null && { question: request.question }),
      ...(secondPageId && onPage?.pages.some((p) => p.id === secondPageId) && { secondPageId }),
    });
  return (
    <button type="button" onClick={again}>
      <Sparkles aria-hidden="true" />
      {t(label)}
    </button>
  );
}

/** Exigence telle que la fenêtre du brouillon Gherkin la propose. */
export const gherkinOption = (r: RequirementDto): GherkinRequirementOption => ({
  id: r.id,
  reference: r.reference,
  title: r.title,
  featureLanguage: r.featureLanguage,
});

/**
 * Éléments d'où une demande repart, d'après l'initiative chargée, comme depuis
 * l'onglet « Assistant » de l'élément : la page d'origine ; l'action, encore non
 * fermée ; l'exigence, encore de solution fonctionnelle.
 */
function useAskAgainContexts(data: InitiativeData): (request: AssistantRequestDto) => AskAgainContexts {
  const ticketTypes = useTicketTypes();
  return (request) => {
    const first = request.elementIds[0];
    // Question libre (AS42) : depuis sa page d'origine si elle s'y range et existe encore, sinon depuis l'initiative.
    if (request.usage === 'free_question') {
      const page = request.placedOnPage ? data.pages.find((p) => p.id === first) : undefined;
      return page ? { onPage: { page, pages: data.pages } } : { pages: data.pages };
    }
    if (isPageUsage(request.usage)) {
      const page = data.pages.find((p) => p.id === first);
      return page ? { onPage: { page, pages: data.pages } } : {};
    }
    if (isActionUsage(request.usage)) {
      const action = data.tickets.find((r) => r.id === first && r.type === 'action');
      return action && !isClosedTicketStatus(ticketTypes, 'action', action.status)
        ? { onAction: { action: { id: action.id, reference: action.reference, title: action.title } } }
        : {};
    }
    if (isRequirementUsage(request.usage)) {
      const functional = data.requirements.filter(acceptsScenarios);
      const requirement = functional.find((r) => r.id === first);
      return requirement ? { onRequirement: { requirement: gherkinOption(requirement), requirements: functional.map(gherkinOption) } } : {};
    }
    return {};
  };
}

/**
 * Fil de l'assistant de l'initiative (AS22, ticket 08) : toutes les demandes de
 * l'auteur sur elle, de la plus ancienne à la plus récente ; la demande et sa
 * suite l'une sous l'autre, alignées à gauche sur la même largeur ; en bas, la
 * saisie des seuls usages sans élément.
 */
export function AssistantThread({ data, requests }: { data: InitiativeData; requests: AssistantRequestDto[] | null }) {
  const { t } = useI18n();
  const initiativeId = data.initiative.id;
  const contextsOf = useAskAgainContexts(data);
  // Une nouvelle clé vide le formulaire, une fois la demande envoyée.
  const [composerKey, setComposerKey] = useState(0);
  const endRef = useRef<HTMLDivElement>(null);
  const count = requests?.length ?? 0;
  // La plus récente en bas, à l'ouverture et à chaque nouvelle demande.
  useEffect(() => {
    if (count > 0) endRef.current?.scrollIntoView({ block: 'end' });
  }, [count]);

  if (!requests) return <p>{t('common.loading')}</p>;
  return (
    <div className="assistant-thread">
      <div className="assistant-thread-head">
        <p className="muted">
          {t('assistant.privacy')} {t('assistant.isolated')}
        </p>
        <div className="section-buttons">
          <EraseAllRequests initiativeId={initiativeId} count={count} />
        </div>
      </div>
      {requests.length === 0 ? (
        <p>{t('assistant.empty')}</p>
      ) : (
        <ol className="assistant-turns">
          {threadRequests(requests).map((request) => (
            <ThreadTurn key={request.id} request={request} contexts={contextsOf(request)} />
          ))}
        </ol>
      )}
      <div ref={endRef} />
      <section className="assistant-composer" aria-label={t('assistant.ask')}>
        <AskAssistantForm key={composerKey} initiativeId={initiativeId} inThread onSent={() => setComposerKey((k) => k + 1)} />
      </section>
    </div>
  );
}

/**
 * Une demande du fil et sa suite (AS22) ; un avis non lu reste replié derrière
 * « Lire l'avis » ou « Voir la raison », et l'ouvrir le marque comme lu (AS23,
 * textes de la maquette).
 */
function ThreadTurn({ request, contexts }: { request: AssistantRequestDto; contexts: AskAgainContexts }) {
  const { t, locale } = useI18n();
  const { ref, open, setOpen } = useRequestOpening<HTMLLIElement>(request, true);
  const unread = isUnread(request);
  return (
    <li ref={ref} className={`assistant-turn${unread ? ' is-unread' : ''}`}>
      <div className="assistant-turn-asked">
        <small className="muted">
          {formatDate(locale, request.createdAt)} · {t(`assistant.mode.${request.mode}`)}
        </small>
        <p>
          <strong>{t(`assistant.usage.${request.usage}`)}</strong>
          {request.elementReferences.length > 0 && <> · {enumeration(locale, request.elementReferences)}</>}
        </p>
        {request.question && <blockquote className="assistant-question-text">{request.question}</blockquote>}
      </div>
      <div className="assistant-turn-answer">
        <p className="assistant-turn-status">
          <span className={`badge status tone-${STATUS_TONE[request.status]}`}>{t(`assistantStatus.${request.status}`)}</span>
          {unread && <UnreadBadge />}
        </p>
        {open || !unread ? (
          <RequestOutcome request={request} contexts={contexts} />
        ) : (
          <div className="section-buttons">
            <button type="button" onClick={() => setOpen(true)}>
              {t(request.status === 'answered' ? 'assistant.readAdvice' : 'assistant.seeReason')}
            </button>
          </div>
        )}
      </div>
    </li>
  );
}

/** Où en est une demande qui n'a pas d'avis : file, travail en cours, échec ou annulation (ticket 08). */
function RequestProgress({ request }: { request: AssistantRequestDto }) {
  const { t, locale } = useI18n();
  switch (request.status) {
    case 'pending':
      return (
        <>
          {request.queueAhead != null && <p>{queuePositionMessage(locale, request.queueAhead)}</p>}
          {request.assistantUnavailable && <p className="assistant-warning">{t('assistant.unavailable')}</p>}
          <p className="muted">{t('assistant.waitingLeave')}</p>
        </>
      );
    case 'running':
      // La question libre sans rien de joint ne lit pas l'initiative (décision du 27.11.2026, AS42).
      return (
        <p>
          {t(readsData(request) ? 'assistant.working' : 'assistant.workingFree', {
            minutes: request.timeoutMinutes ?? '',
          })}
        </p>
      );
    case 'failed':
      return request.failureReason && <p>{t('assistant.failed', { reason: t(`assistantFailure.${request.failureReason}`) })}</p>;
    case 'cancelled':
      return (
        request.cancellationReason && (
          <p>{t('assistant.cancelled', { reason: t(`assistantCancellation.${request.cancellationReason}`) })}</p>
        )
      );
    case 'answered':
      return null;
  }
}

/**
 * Avis (AS22, AS30) : bordure en pointillés, étiquette et icône de l'assistant,
 * pour ne pas le confondre avec une action suggérée ; texte en Markdown (AS27) ;
 * phrase de nature ajoutée par ACTA, jamais demandée au modèle.
 */
function AdviceCard({ request, advice }: { request: AssistantRequestDto; advice: string }) {
  const { t, locale } = useI18n();
  // Question libre sans rien de joint : sans date de lecture ni « Données lues » (AS11, AS42).
  const read = readsData(request);
  const changed = assistantChangesText(locale, request.changes);
  return (
    <article className="assistant-advice">
      <header>
        <span className="assistant-advice-kicker">
          <Sparkles aria-hidden="true" />
          {t('assistant.adviceKicker')}
        </span>
        <small className="muted">
          {read ? request.readAt && readAtText(locale, request.readAt, t) : t('assistant.readNothing')} ·{' '}
          {t(`assistant.mode.${request.mode}`)}
        </small>
      </header>
      {/* Signal de changement : éléments transmis modifiés depuis la lecture (AS19). */}
      {changed && (
        <p className="assistant-warning assistant-changed">
          <RefreshCw aria-hidden="true" />
          {changed}
        </p>
      )}
      {/* Mise en garde de la relecture de cohérence, ajoutée par ACTA, jamais demandée au modèle (AS30). */}
      {request.usage === 'review_page' && (
        <p className="assistant-warning">
          <AlertTriangle aria-hidden="true" />
          {t('assistant.caution.review_page')}
        </p>
      )}
      {/* Mise en garde du brouillon Gherkin, ajoutée par ACTA (AS30). */}
      {request.usage === 'draft_gherkin' && (
        <p className="assistant-warning">
          <AlertTriangle aria-hidden="true" />
          {t('assistant.caution.draft_gherkin')}
        </p>
      )}
      <div className="assistant-advice-text">
        <RichText source={advice} />
      </div>
      <p className="assistant-nature">{t('assistant.nature')}</p>
      {read && (
        <Transmitted
          title="assistant.dataRead"
          initiallyOpen={false}
          usage={request.usage}
          references={request.elementReferences}
          initiativeSent={request.initiativeSent}
        />
      )}
    </article>
  );
}
