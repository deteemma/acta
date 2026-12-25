// Séance de questionnement (spécification « L'assistant qui oriente le BA », AO33
// à AO48 ; variante B de la maquette) : le bouton de l'écran d'un thème et de
// l'avis d'orientation, le panneau latéral par-dessus l'écran du thème, avec les
// tours puis la conclusion ou l'abandon, et la liste de mes séances. Privée à son auteur.
// Le panneau fait partie de l'adresse : « Précédent » le referme.
import {
  type BabokDto,
  can,
  concludesInstead,
  type EndedSessionDto,
  type InitiativeDto,
  isUnread,
  MAX_ANSWER_LENGTH,
  MAX_QUESTIONING_TURNS,
  type OpenQuestioningSessionDto,
  type QuestioningSessionDto,
  questioningStep,
  type QuestioningTurnDto,
  resumesSession,
  type SessionConclusionDto,
  type SessionPanel,
  type ThemeNumber,
  themeName,
} from '@app/shared';
import { MessagesSquare, Sparkles, Trash2, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import { api } from './api';
import { ConfirmedButton, notifyAssistantWork, onAssistantWork, POLL_MS, refusalError } from './assistant';
import { isOrientationOffered } from './auth';
import { ErrorMessage, toUiError, type UiError } from './errors';
import { useI18n } from './i18n';
import type { InitiativeData } from './initiative-tree';
import { ProposalCards } from './proposal-card';
import { useScreens } from './screens';
import { formatDateTime } from './team-section';
import { useUnsavedForm } from './unsaved-changes';

export interface QuestioningState {
  /** Undefined tant qu'elle se charge ; null sans séance ouverte, ou sans cette fonction (AO4). */
  session: QuestioningSessionDto | null | undefined;
  /** Séance vue ouverte par cet écran et terminée depuis : son panneau passe à sa conclusion (AO44). */
  endedSessionId: string | null;
  error: UiError | null;
  /** Séance rendue par un envoi. */
  update: (session: QuestioningSessionDto | null) => void;
  reload: () => void;
}

interface LoadedSession {
  initiativeId: string;
  session: QuestioningSessionDto | null;
  endedSessionId: string | null;
  error: UiError | null;
}

/** Ma séance ouverte sur l'initiative, relue tant que l'assistant n'a pas répondu. */
export function useQuestioningSession(initiativeId: string): QuestioningState {
  const offered = isOrientationOffered();
  const [loaded, setLoaded] = useState<LoadedSession | null>(null);
  const update = useCallback(
    (session: QuestioningSessionDto | null) =>
      setLoaded((previous) => {
        const known = previous?.initiativeId === initiativeId ? previous : null;
        return { initiativeId, session, endedSessionId: session ? null : (known?.session?.id ?? known?.endedSessionId ?? null), error: null };
      }),
    [initiativeId],
  );
  const reload = useCallback(() => {
    api.getQuestioningSession(initiativeId).then(
      ({ session }) => update(session),
      // Une relecture sans réponse garde la séance affichée.
      (e: unknown) =>
        setLoaded((previous) =>
          previous?.initiativeId === initiativeId && previous.session
            ? previous
            : { initiativeId, session: null, endedSessionId: null, error: toUiError(e) },
        ),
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

  if (!offered) return { session: null, endedSessionId: null, error: null, update, reload };
  return { session: current?.session, endedSessionId: current?.endedSessionId ?? null, error: current?.error ?? null, update, reload };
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

interface PanelProps {
  data: InitiativeData;
  theme: ThemeNumber;
  state: QuestioningState;
  babok: BabokDto | null;
  myId: string | null;
}

/**
 * Panneau latéral de la séance ; « Fermer » laisse l'écran du thème, sans perdre la
 * séance (AO35). `session` : `true`, la séance ouverte ; sinon l'identifiant d'une
 * séance terminée, relue avec sa conclusion (AO44).
 */
export function QuestioningPanel({ session, ...props }: PanelProps & { session: SessionPanel }) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const { theme } = props;
  const initiativeId = props.data.initiative.id;
  const title = useRef<HTMLHeadingElement>(null);

  // Le focus suit le panneau à son ouverture.
  useEffect(() => title.current?.focus(), []);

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
        {session === true ? <OpenSession {...props} /> : <EndedSession key={session} {...props} sessionId={session} />}
      </div>
    </aside>
  );
}

/** Le tour prêt, ou la conclusion, est sous les yeux de son auteur : il n'est plus non lu (AO40). */
function useMarkRead(initiativeId: string, session: QuestioningSessionDto | null | undefined) {
  const sessionId = session?.id;
  const unread = session?.turns.some(isUnread) ?? false;
  useEffect(() => {
    if (!sessionId || !unread) return;
    // Sans réponse, il reste non lu jusqu'à la prochaine ouverture.
    api.openQuestioningSession(initiativeId, sessionId).then(notifyAssistantWork, () => undefined);
  }, [initiativeId, sessionId, unread]);
}

/**
 * Les tours déjà répondus, du premier au dernier ; dans une séance terminée, aussi
 * celui dont les questions sont restées sans réponse à l'abandon (AO41).
 */
function PastTurns({ session }: { session: QuestioningSessionDto }) {
  return session.turns
    .filter((turn) => (session.status === 'open' ? turn.answers : turn.questions))
    .map((turn) => <PastTurn key={turn.number} turn={turn} />);
}

/** Question de confirmation, qui prévient si des réponses saisies n'ont pas été envoyées (AO41, AO45). */
function useSessionConfirm() {
  const { t } = useI18n();
  return (question: 'questioning.abandonConfirm' | 'questioning.eraseConfirm', unsent: boolean) =>
    unsent ? `${t(question)} ${t('questioning.unsentLost')}` : t(question);
}

/** « Effacer la séance », après confirmation, à tout moment (AO45) : on reste sur l'écran du thème. */
function EraseSession({
  initiativeId,
  theme,
  sessionId,
  unsent = false,
  onErased,
}: {
  initiativeId: string;
  theme: ThemeNumber;
  sessionId: string;
  unsent?: boolean;
  onErased?: () => void;
}) {
  const { t } = useI18n();
  const confirmText = useSessionConfirm();
  const { replaceScreen } = useScreens();
  return (
    <ConfirmedButton
      id={`erase-session-${sessionId}`}
      label={t('questioning.erase')}
      icon={<Trash2 aria-hidden="true" />}
      question={confirmText('questioning.eraseConfirm', unsent)}
      onConfirm={async () => {
        await api.eraseQuestioningSession(initiativeId, sessionId);
        replaceScreen({ kind: 'theme', initiativeId, theme });
        onErased?.();
        notifyAssistantWork();
      }}
    />
  );
}

/** « Abandonner la séance », après confirmation (AO41) : le panneau reste ouvert sur la séance abandonnée. */
function AbandonSession({
  initiativeId,
  sessionId,
  unsent,
  onAbandoned,
}: {
  initiativeId: string;
  sessionId: string;
  unsent: boolean;
  onAbandoned: () => void;
}) {
  const { t } = useI18n();
  const confirmText = useSessionConfirm();
  return (
    <ConfirmedButton
      id={`abandon-session-${sessionId}`}
      label={t('questioning.abandon')}
      question={confirmText('questioning.abandonConfirm', unsent)}
      onConfirm={async () => {
        await api.abandonQuestioningSession(initiativeId, sessionId);
        onAbandoned();
        notifyAssistantWork();
      }}
    />
  );
}

/** La séance ouverte : ses tours, et le tour en cours ou l'attente de l'assistant (AO35, AO36). */
function OpenSession({ data: { initiative }, theme, state }: PanelProps) {
  const { t, locale } = useI18n();
  const { replaceScreen } = useScreens();
  const { session, endedSessionId, error, update, reload } = state;
  const initiativeId = initiative.id;
  const [sendError, setSendError] = useState<UiError | null>(null);
  /** Tour où des réponses sont saisies sans être envoyées, par sa clé. */
  const [typedTurn, setTypedTurn] = useState<string | null>(null);

  // La séance vient de se conclure, ou d'être abandonnée : la voici terminée (AO41, AO44). Adresse sans séance ouverte,
  // ou celle d'un autre thème : l'écran suit la séance (AO34).
  const sessionTheme = session?.theme;
  const gone = session === null && !error;
  useEffect(() => {
    if (gone) replaceScreen({ kind: 'theme', initiativeId, theme, ...(endedSessionId && { session: endedSessionId }) });
    else if (sessionTheme !== undefined && sessionTheme !== theme) {
      replaceScreen({ kind: 'theme', initiativeId, theme: sessionTheme, session: true });
    }
  }, [gone, endedSessionId, sessionTheme, theme, initiativeId, replaceScreen]);

  const sessionId = session?.id;
  useMarkRead(initiativeId, session);

  async function send(call: (sessionId: string) => Promise<OpenQuestioningSessionDto>): Promise<boolean> {
    if (!sessionId) return false;
    try {
      const { session: next } = await call(sessionId);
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
  const answering = step === 'answering' || step === 'concludeOnly';
  const turnKey = `${sessionId}:${current?.number}`;
  const unsent = answering && typedTurn === turnKey;
  // Droits lus avec la séance : une initiative archivée ailleurs, panneau ouvert, se voit à la relecture suivante (AO43).
  const writable = canConduct(initiative) && (session?.writable ?? true);
  return (
    <>
      <ErrorMessage error={error} />
      {session === undefined && <p>{t('common.loading')}</p>}
      {session && !writable && <p className="assistant-warning">{t('questioning.readOnly')}</p>}
      {session && <PastTurns session={session} />}
      {step === 'waiting' && (
        <p className="questioning-waiting" role="status">
          {t('questioning.waiting')}
        </p>
      )}
      {writable && current?.assistantUnavailable && <p className="assistant-warning">{t('assistant.unavailable')}</p>}
      {step === 'stopped' && current && (
        <StoppedTurn
          turn={current}
          writable={writable}
          onResend={(conclude) => send((id) => api.resendQuestioningTurn(initiativeId, id, { locale, conclude }))}
        />
      )}
      {/* Refusé faute de droits : le texte de lecture seule l'explique déjà. */}
      {writable && <ErrorMessage error={sendError} />}
      {session && current && answering && (
        <CurrentTurn
          key={turnKey}
          turn={current}
          writable={writable}
          onTyped={(typed) => setTypedTurn(typed ? turnKey : null)}
          onSend={
            step === 'answering'
              ? (answers) => send((id) => api.sendQuestioningAnswers(initiativeId, id, { turn: current.number, answers, locale }))
              : null
          }
          onConclude={(answers) => send((id) => api.concludeQuestioningSession(initiativeId, id, { turn: current.number, answers, locale }))}
        />
      )}
      {session && (
        <div className="button-row">
          <AbandonSession initiativeId={initiativeId} sessionId={session.id} unsent={unsent} onAbandoned={() => update(null)} />
          <EraseSession initiativeId={initiativeId} theme={theme} sessionId={session.id} unsent={unsent} onErased={() => update(null)} />
        </div>
      )}
    </>
  );
}

/** Une séance terminée : ses tours, puis sa conclusion, ou son abandon ; plus aucun tour (AO41, AO44). */
function EndedSession({ data, theme, babok, myId, sessionId }: PanelProps & { sessionId: string }) {
  const { t } = useI18n();
  const { replaceScreen } = useScreens();
  const { initiative } = data;
  const initiativeId = initiative.id;
  const [session, setSession] = useState<QuestioningSessionDto | null | undefined>(undefined);
  const [error, setError] = useState<UiError | null>(null);
  const [version, setVersion] = useState(0);
  const reload = useCallback(() => setVersion((v) => v + 1), []);

  // Relue aussi quand l'initiative change, comme l'avis : l'élément d'une proposition retenue a pu l'être.
  useEffect(() => {
    let current = true;
    api.getQuestioningSessionById(initiative.id, sessionId).then(
      (loaded) => {
        if (!current) return;
        setSession(loaded.session);
        setError(null);
      },
      (e: unknown) => current && setError(toUiError(e)),
    );
    return () => {
      current = false;
    };
  }, [initiative, sessionId, version]);

  // Séance introuvable : l'écran du thème ; encore ouverte, ou d'un autre thème : l'écran la suit.
  const gone = session === null;
  const open = session?.status === 'open';
  const sessionTheme = session?.theme;
  useEffect(() => {
    if (gone) replaceScreen({ kind: 'theme', initiativeId, theme });
    else if (sessionTheme !== undefined && (open || sessionTheme !== theme)) {
      replaceScreen({ kind: 'theme', initiativeId, theme: sessionTheme, session: open || sessionId });
    }
  }, [gone, open, sessionTheme, theme, initiativeId, sessionId, replaceScreen]);
  useMarkRead(initiativeId, session);

  return (
    <>
      <ErrorMessage error={error} />
      {session === undefined && !error && <p>{t('common.loading')}</p>}
      {session && <PastTurns session={session} />}
      {session?.conclusion && (
        <Conclusion conclusion={session.conclusion} sessionId={sessionId} data={data} babok={babok} myId={myId} onChanged={reload} />
      )}
      {session?.status === 'abandoned' && <p>{t('questioning.abandoned')}</p>}
      {session && !open && (
        <div className="button-row">
          <EraseSession initiativeId={initiativeId} theme={theme} sessionId={sessionId} />
        </div>
      )}
    </>
  );
}

/** Conclusion (AO44) : la synthèse, les propositions, puis la note de séance et « Effacer » (AO48). */
function Conclusion({
  conclusion,
  sessionId,
  data,
  babok,
  myId,
  onChanged,
}: {
  conclusion: SessionConclusionDto;
  sessionId: string;
  data: InitiativeData;
  babok: BabokDto | null;
  myId: string | null;
  onChanged: () => void;
}) {
  const { t } = useI18n();
  const heading = useRef<HTMLHeadingElement>(null);
  // Après plusieurs tours, la conclusion serait sous le bas du panneau.
  useEffect(() => heading.current?.scrollIntoView({ block: 'start' }), []);
  return (
    <section className="questioning-conclusion">
      <h3 ref={heading}>{t('questioning.conclusion')}</h3>
      <section>
        <h3>{t('questioning.synthesis')}</h3>
        <p className="orientation-text">{conclusion.synthesis}</p>
      </section>
      {/* Seules les cartes ont besoin du référentiel. */}
      {babok && <ProposalCards list={conclusion} source={{ sessionId }} data={data} babok={babok} myId={myId} onChanged={onChanged} />}
      {conclusion.note && (
        <section>
          <h3>{t('questioning.notes')}</h3>
          <p className="orientation-text">{conclusion.note}</p>
          <p className="muted">{t('questioning.notesHint')}</p>
          <ConfirmedButton
            id={`note-${sessionId}`}
            label={t('questioning.eraseNote')}
            question={t('questioning.eraseNoteConfirm')}
            onConfirm={async () => {
              await api.eraseSessionNote(data.initiative.id, sessionId);
              onChanged();
            }}
          />
        </section>
      )}
    </section>
  );
}

/**
 * « Mes séances sur ce thème », repliée, sous les sections du thème : les séances
 * conclues et abandonnées, et la séance ouverte quand elle est en lecture seule, que
 * plus aucun bouton n'ouvre alors (AO43, décisions du 25.12.2026) ; absente sans
 * séance. Seul leur auteur les voit.
 */
export function MySessions({ initiative, theme, state }: { initiative: InitiativeDto; theme: ThemeNumber; state: QuestioningState }) {
  const { t, locale } = useI18n();
  const { goTo } = useScreens();
  const initiativeId = initiative.id;
  const offered = isOrientationOffered();
  const [loaded, setLoaded] = useState<{ initiativeId: string; sessions: EndedSessionDto[] } | null>(null);
  // Relue aussi quand une séance est effacée.
  const [version, setVersion] = useState(0);
  useEffect(() => onAssistantWork(() => setVersion((v) => v + 1)), []);
  // Relue quand la séance ouverte se termine.
  const openSessionId = state.session === undefined ? undefined : (state.session?.id ?? null);
  useEffect(() => {
    if (!offered || openSessionId === undefined) return;
    let current = true;
    api.listEndedSessions(initiativeId).then(
      (sessions) => current && setLoaded({ initiativeId, sessions }),
      // Liste d'appoint : sans réponse, celle déjà lue reste, et l'écran du thème n'est pas gêné.
      () => undefined,
    );
    return () => {
      current = false;
    };
  }, [offered, initiativeId, openSessionId, version]);
  const readOnly = !canConduct(initiative) && state.session?.theme === theme;
  const ended = loaded?.initiativeId === initiativeId ? loaded.sessions.filter((session) => session.theme === theme) : [];
  const count = ended.length + (readOnly ? 1 : 0);
  if (count === 0) return null;
  const line = (session: SessionPanel, label: string) => (
    <li key={String(session)}>
      <button type="button" className="link" onClick={() => void goTo({ kind: 'theme', initiativeId, theme, session })}>
        {label}
      </button>
    </li>
  );
  return (
    <details className="questioning-sessions">
      <summary>{t('questioning.mySessions', { n: count })}</summary>
      <ul>
        {readOnly && line(true, t('questioning.openReadOnly'))}
        {ended.map((session) => line(session.id, t(`questioning.endedOn.${session.status}`, { date: formatDateTime(locale, session.endedAt) })))}
      </ul>
    </details>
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
      <h3>{t('questioning.round', { n: turn.number, max: MAX_QUESTIONING_TURNS })}</h3>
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

/**
 * Tour ou conclusion qui n'a pas abouti, avec sa raison, et « Renvoyer » ; pour un tour,
 * aussi « Conclure maintenant », sur les réponses déjà données (AO42). Un tour
 * annulé, ses droits perdus, le dit une fois la séance redevenue utilisable ; en
 * lecture seule (`writable` faux), le panneau l'explique déjà (AO43).
 */
function StoppedTurn({
  turn,
  writable,
  onResend,
}: {
  turn: QuestioningTurnDto;
  writable: boolean;
  onResend: (conclude: boolean) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const [sending, setSending] = useState(false);
  const resend = (conclude: boolean) => {
    setSending(true);
    void onResend(conclude).finally(() => setSending(false));
  };
  const accessLost = turn.cancellationReason === 'accessLost';
  const reason = turn.failureReason
    ? t(`assistantFailure.${turn.failureReason}`)
    : turn.cancellationReason && t(`assistantCancellation.${turn.cancellationReason}`);
  return (
    <>
      {(writable || !accessLost) && (
        <p className="error" role="alert">
          {accessLost ? t('questioning.turnCancelled') : t('questioning.turnFailed', { reason: reason ?? '' })}
        </p>
      )}
      {writable && (
        <div className="button-row">
          <button type="button" className="primary" disabled={sending} onClick={() => resend(false)}>
            {t('questioning.resend')}
          </button>
          {concludesInstead(turn) && (
            <button type="button" className="ghost" disabled={sending} onClick={() => resend(true)}>
              {t('questioning.concludeNow')}
            </button>
          )}
        </div>
      )}
    </>
  );
}

/**
 * Tour en cours (AO35, AO36) : une réponse facultative par question. Sans `onSend`,
 * 5e tour : il ne reste que « Conclure maintenant ». Sans `writable`, l'auteur n'a
 * plus le droit de répondre : les questions seules.
 */
function CurrentTurn({
  turn,
  writable,
  onTyped,
  onSend,
  onConclude,
}: {
  turn: QuestioningTurnDto;
  writable: boolean;
  /** À chaque saisie : vrai si une réponse au moins n'est pas vide. */
  onTyped: (typed: boolean) => void;
  onSend: ((answers: string[]) => Promise<boolean>) | null;
  /** « Conclure maintenant », à tout tour : les réponses partent avec la demande. */
  onConclude: (answers: string[]) => Promise<boolean>;
}) {
  const { t } = useI18n();
  const questions = turn.questions ?? [];
  const [answers, setAnswers] = useState(() => questions.map(() => ''));
  const [sending, setSending] = useState(false);
  function typeAnswer(index: number, text: string) {
    const typed = answers.map((answer, i) => (i === index ? text : answer));
    setAnswers(typed);
    onTyped(typed.some((answer) => answer.trim() !== ''));
  }
  async function deliver(to: (answers: string[]) => Promise<boolean>) {
    setSending(true);
    try {
      return await to(answers);
    } finally {
      setSending(false);
    }
  }
  const tracked = Object.fromEntries(answers.map((answer, index) => [`answer${index}`, answer]));
  const submit = useUnsavedForm(tracked, () => deliver(onSend ?? onConclude));
  return (
    <form className="questioning-turn" onSubmit={submit}>
      <h3>{t('questioning.round', { n: turn.number, max: MAX_QUESTIONING_TURNS })}</h3>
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
              onChange={(e) => typeAnswer(index, e.target.value)}
            />
          </label>
        ) : (
          <Question key={index} text={question} />
        ),
      )}
      {writable && (
        <div className="button-row">
          <button type="submit" className="primary" disabled={sending}>
            {t(onSend ? 'questioning.sendAnswers' : 'questioning.concludeNow')}
          </button>
          {onSend && (
            <button type="button" className="ghost" disabled={sending} onClick={() => void deliver(onConclude)}>
              {t('questioning.concludeNow')}
            </button>
          )}
        </div>
      )}
    </form>
  );
}
