// Séance de questionnement (spécification « L'assistant qui oriente le BA », AO33
// à AO40 ; variante B de la maquette) : le bouton de l'écran d'un thème et de
// l'avis d'orientation, et le panneau latéral par-dessus l'écran du thème. Privée à
// son auteur. Le panneau fait partie de l'adresse : « Précédent » le referme.
import {
  can,
  type InitiativeDto,
  isUnread,
  MAX_ANSWER_LENGTH,
  type QuestioningSessionDto,
  questioningStep,
  type QuestioningTurnDto,
  resumesSession,
  type ThemeNumber,
  themeName,
} from '@app/shared';
import { MessagesSquare, Sparkles, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { notifyAssistantWork, onAssistantWork, POLL_MS, refusalError } from './assistant';
import { isOrientationOffered } from './auth';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import { useScreens } from './screens';
import { useUnsavedForm } from './unsaved-changes';

export interface QuestioningState {
  /** Undefined tant qu'elle se charge ; null sans séance ouverte, ou sans cette fonction (AO4). */
  session: QuestioningSessionDto | null | undefined;
  error: UiError | null;
  /** Séance rendue par un envoi. */
  update: (session: QuestioningSessionDto | null) => void;
  reload: () => void;
}

/** Ma séance ouverte sur l'initiative, relue tant que l'assistant n'a pas répondu. */
export function useQuestioningSession(initiativeId: string): QuestioningState {
  const offered = isOrientationOffered();
  const [loaded, setLoaded] = useState<{ initiativeId: string; session: QuestioningSessionDto | null; error: UiError | null } | null>(null);
  const update = useCallback((session: QuestioningSessionDto | null) => setLoaded({ initiativeId, session, error: null }), [initiativeId]);
  const reload = useCallback(() => {
    api.getQuestioningSession(initiativeId).then(
      ({ session }) => update(session),
      // Une relecture sans réponse garde la séance affichée.
      (e: unknown) =>
        setLoaded((previous) => (previous?.initiativeId === initiativeId && previous.session ? previous : { initiativeId, session: null, error: toUiError(e) })),
    );
  }, [initiativeId, update]);

  useEffect(() => {
    if (!offered) return;
    reload();
    return onAssistantWork(reload);
  }, [offered, reload]);

  const current = loaded?.initiativeId === initiativeId ? loaded : null;
  const waiting = current?.session ? questioningStep(current.session.turns) === 'waiting' : false;
  useEffect(() => {
    if (!waiting) return;
    const timer = setInterval(reload, POLL_MS);
    return () => clearInterval(timer);
  }, [waiting, reload]);

  if (!offered) return { session: null, error: null, update, reload };
  return { session: current?.session, error: current?.error ?? null, update, reload };
}

const canConduct = (initiative: InitiativeDto) =>
  can(initiative.myRole, 'conductQuestioningSession', { archived: initiative.archivedAt != null });

/** Le bouton est proposé : ni à un lecteur, ni sur une initiative archivée, ni sans cette fonction (AO4, AO34). */
export const canBeQuestioned = (initiative: InitiativeDto) => isOrientationOffered() && canConduct(initiative);

/**
 * « Être questionné sur ce thème », ou « Reprendre la séance » si la séance ouverte
 * porte sur lui (AO34). Avec une séance ouverte sur un autre thème, elle s'ouvre, sur
 * l'écran de son thème. Absent pour un lecteur et sur une initiative archivée.
 */
export function QuestioningButton({ initiative, theme, state }: { initiative: InitiativeDto; theme: ThemeNumber; state: QuestioningState }) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<UiError | null>(null);
  const { session, update } = state;
  if (!canBeQuestioned(initiative)) return null;

  const openPanel = (at: ThemeNumber) => goTo({ kind: 'theme', initiativeId: initiative.id, theme: at, session: true });
  async function start() {
    setStarting(true);
    try {
      const started = (await api.startQuestioningSession(initiative.id, { theme, locale })).session;
      setError(null);
      update(started);
      notifyAssistantWork();
      await openPanel(started?.theme ?? theme);
    } catch (e) {
      setError(refusalError(e, t, null));
    } finally {
      setStarting(false);
    }
  }
  return (
    <>
      <button
        type="button"
        disabled={session === undefined || starting}
        onClick={() => void (session ? openPanel(session.theme) : start())}
      >
        <MessagesSquare /> {t(resumesSession(session ?? null, theme) ? 'questioning.resume' : 'questioning.start')}
      </button>
      <ErrorMessage error={error} />
    </>
  );
}

/** Panneau latéral de la séance ; « Fermer » laisse l'écran du thème, sans perdre la séance (AO35). */
export function QuestioningPanel({ initiative, theme, state }: { initiative: InitiativeDto; theme: ThemeNumber; state: QuestioningState }) {
  const { t, locale } = useI18n();
  const { goTo, replaceScreen } = useScreens();
  const title = useRef<HTMLHeadingElement>(null);
  const { session, error, update, reload } = state;
  const initiativeId = initiative.id;
  const [sendError, setSendError] = useState<UiError | null>(null);

  // Le focus suit le panneau à son ouverture.
  useEffect(() => title.current?.focus(), []);

  // Adresse sans séance ouverte, ou celle d'un autre thème : l'écran suit la séance (AO34).
  const sessionTheme = session?.theme;
  const gone = session === null && !error;
  useEffect(() => {
    if (gone) replaceScreen({ kind: 'theme', initiativeId, theme });
    else if (sessionTheme !== undefined && sessionTheme !== theme) {
      replaceScreen({ kind: 'theme', initiativeId, theme: sessionTheme, session: true });
    }
  }, [gone, sessionTheme, theme, initiativeId, replaceScreen]);

  // Le tour prêt est sous les yeux de son auteur : il n'est plus non lu (AO40).
  const sessionId = session?.id;
  const unread = session?.turns.some(isUnread) ?? false;
  useEffect(() => {
    if (!sessionId || !unread) return;
    // Sans réponse, il reste non lu jusqu'à la prochaine ouverture.
    api.openQuestioningSession(initiativeId, sessionId).then(notifyAssistantWork, () => undefined);
  }, [initiativeId, sessionId, unread]);

  async function send(turn: number, answers: string[]): Promise<boolean> {
    if (!sessionId) return false;
    try {
      const { session: next } = await api.sendQuestioningAnswers(initiativeId, sessionId, { turn, answers, locale });
      setSendError(null);
      update(next);
      notifyAssistantWork();
      return true;
    } catch (e) {
      setSendError(refusalError(e, t, null));
      reload();
      return false;
    }
  }

  const step = session ? questioningStep(session.turns) : null;
  const current = session?.turns.at(-1);
  return (
    <aside className="questioning-panel" aria-label={t('questioning.title')}>
      <header>
        <div>
          <small className="muted">
            {t('theme.kicker', { n: theme })} · {themeName(locale, theme)}
          </small>
          <h2 ref={title} tabIndex={-1}>
            {t('questioning.title')}
          </h2>
        </div>
        <button
          type="button"
          className="modal-close"
          aria-label={t('panel.close')}
          title={t('panel.close')}
          onClick={() => void goTo({ kind: 'theme', initiativeId, theme })}
        >
          <X />
        </button>
      </header>
      <div className="questioning-body">
        <p className="muted">{t('questioning.private')}</p>
        <ErrorMessage error={error} />
        {session === undefined && <p>{t('common.loading')}</p>}
        {session?.turns.filter((turn) => turn.answers).map((turn) => <PastTurn key={turn.number} turn={turn} />)}
        {step === 'waiting' && (
          <p className="questioning-waiting" role="status">
            {t('questioning.waiting')}
          </p>
        )}
        {step === 'stopped' && current && <StoppedTurn turn={current} />}
        <ErrorMessage error={sendError} />
        {session && current && (step === 'answering' || step === 'concludeOnly') && (
          <CurrentTurn
            key={`${session.id}:${current.number}`}
            turn={current}
            writable={canConduct(initiative)}
            onSend={step === 'answering' ? (answers) => send(current.number, answers) : null}
          />
        )}
      </div>
    </aside>
  );
}

function Question({ text }: { text: string }) {
  return (
    <span className="questioning-question">
      <Sparkles aria-hidden="true" /> {text}
    </span>
  );
}

/** Tour déjà répondu : les questions et les réponses, ou « Sans réponse » (AO35). */
function PastTurn({ turn }: { turn: QuestioningTurnDto }) {
  const { t } = useI18n();
  return (
    <section className="questioning-past">
      <h3>{t('questioning.round', { n: turn.number })}</h3>
      {turn.questions?.map((question, index) => {
        const answer = turn.answers?.[index];
        return (
          <div key={index}>
            <p>
              <Question text={question} />
            </p>
            <p className={`questioning-answer${answer ? '' : ' muted'}`}>{answer ?? t('questioning.noAnswer')}</p>
          </div>
        );
      })}
    </section>
  );
}

/** Tour échoué ou annulé, avec sa raison ; « Renvoyer » arrive au ticket 20 (AO42). */
function StoppedTurn({ turn }: { turn: QuestioningTurnDto }) {
  const { t } = useI18n();
  const reason = turn.failureReason
    ? t(`assistantFailure.${turn.failureReason}`)
    : turn.cancellationReason && t(`assistantCancellation.${turn.cancellationReason}`);
  return reason ? (
    <p className="error" role="alert">
      {t('questioning.turnFailed', { reason })}
    </p>
  ) : null;
}

/**
 * Tour en cours (AO35, AO36) : une réponse facultative par question. Sans `onSend`,
 * 5e tour : il ne reste que « Conclure maintenant », actif au ticket 19. Sans
 * `writable`, l'auteur n'a plus le droit de répondre : les questions seules.
 */
function CurrentTurn({
  turn,
  writable,
  onSend,
}: {
  turn: QuestioningTurnDto;
  writable: boolean;
  onSend: ((answers: string[]) => Promise<boolean>) | null;
}) {
  const { t } = useI18n();
  const questions = turn.questions ?? [];
  const [answers, setAnswers] = useState(() => questions.map(() => ''));
  const [sending, setSending] = useState(false);
  // Au 5e tour, rien ne s'envoie encore : quitter ne propose pas d'enregistrer (ticket 19).
  const tracked = onSend ? Object.fromEntries(answers.map((answer, index) => [`answer${index}`, answer])) : {};
  const submit = useUnsavedForm(tracked, async () => {
    if (!onSend) return false;
    setSending(true);
    try {
      return await onSend(answers);
    } finally {
      setSending(false);
    }
  });
  return (
    <form className="questioning-turn" onSubmit={submit}>
      <h3>{t('questioning.round', { n: turn.number })}</h3>
      {questions.map((question, index) =>
        writable ? (
          <label key={index}>
            <Question text={question} />
            <textarea
              rows={3}
              // Compte en unités UTF-16, jamais moins que le compte en caractères : la limite tient.
              maxLength={MAX_ANSWER_LENGTH}
              placeholder={t('questioning.yourAnswer')}
              value={answers[index]}
              onChange={(e) => setAnswers(answers.map((answer, i) => (i === index ? e.target.value : answer)))}
            />
          </label>
        ) : (
          <Question key={index} text={question} />
        ),
      )}
      {writable && (
        <div className="questioning-actions">
          {onSend && (
            <button type="submit" className="primary" disabled={sending}>
              {t('questioning.sendAnswers')}
            </button>
          )}
          {/* La conclusion arrive au ticket 19. */}
          <button type="button" className="ghost" disabled>
            {t('questioning.concludeNow')}
          </button>
        </div>
      )}
    </form>
  );
}
