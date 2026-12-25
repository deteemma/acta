// Séance de questionnement (spécification « L'assistant qui oriente le BA »,
// `.scratch/assistant-orientation/spec.md`, AO33 à AO40 ; ADR-0035) : ce que
// l'assistant reçoit à chaque tour, ce qu'ACTA garde de sa réponse, et où en est la séance.
import { z } from 'zod';
import { type AssistantContext, assistantContextText, type OptionalContextSection } from './assistant-context.js';
import {
  type AssistantProposal,
  isRecord,
  type JsonSchema,
  objectSchema,
  parseProposals,
  type ProposalChoice,
  type ProposalListDto,
  type ProposalReading,
  proposalSchema,
  type RejectedProposal,
  stringSchema,
  textOf,
} from './assistant-proposals.js';
import {
  type AssistantCancellationReason,
  type AssistantFailureReason,
  type AssistantRequestStatus,
  isFinalStatus,
  questionLength,
} from './assistant-requests.js';
import { colon, type Locale, LOCALES, translate } from './i18n.js';
import { ANSWER_LANGUAGE, type ChatMessage, directCallInstructions, excludedProposalsText, proposalsInstruction } from './orientation-advice.js';
import {
  isThemeNumber,
  OUTSIDE_THEMES,
  type PageThemeSource,
  type ThemeContent,
  themeCountsLabel,
  themeDefinition,
  type ThemeElementKind,
  themeName,
  type ThemeNumber,
  type ThemeSourceData,
} from './themes.js';
import type { TicketType } from './ticket-type-catalog.js';

/** Éléments de l'initiative, avec ce qui les retrouve dans les données lues et le texte des scénarios (AO37). */
export interface QuestioningSource extends ThemeSourceData {
  needs: readonly { id: string; reference: string }[];
  requirements: readonly { id: string; reference: string }[];
  scenarios: readonly { id: string; reference: string; title: string; text: string; requirement: string }[];
  tickets: readonly { id: string; type: TicketType; reference: string }[];
  pages: readonly ({ id: string; reference: string } & PageThemeSource)[];
}

/** Rubriques facultatives des données lues, par sorte d'élément du thème. */
const SECTION_OF_KIND: Partial<Record<ThemeElementKind, OptionalContextSection>> = {
  stakeholder: 'stakeholders',
  need: 'needs',
  requirement: 'requirements',
};

/**
 * Données d'une séance (AO37) : les faits calculés de toute l'initiative, sa
 * fiche, les éléments du thème en détail, ses tâches BABOK, et le reste en
 * nombres par thème. Les pages du thème sont listées, sans leur contenu
 * (décision du 21.12.2026).
 */
export function questioningDataText(
  locale: Locale,
  data: AssistantContext,
  contents: readonly ThemeContent<QuestioningSource>[],
  theme: ThemeNumber,
): string {
  const { taskIds, kinds } = themeDefinition(theme);
  const groups = contents.find((c) => c.place === theme)?.groups ?? [];
  const references = new Set(groups.flatMap((g) => (g.kind === 'stakeholder' ? [] : g.items.map((item) => item.reference))));
  const inTheme = (element: { reference: string }) => references.has(element.reference);
  const detail = assistantContextText(
    locale,
    {
      ...data,
      needs: data.needs.filter(inTheme),
      requirements: data.requirements.filter(inTheme),
      tickets: data.tickets.filter(inTheme),
      pages: data.pages.filter(inTheme),
      babok: data.babok && { tasks: data.babok.tasks.filter((task) => taskIds.includes(task.id)), agileHorizons: null },
    },
    { whole: data, sections: new Set(kinds.flatMap((kind) => SECTION_OF_KIND[kind] ?? [])) },
  );
  const scenarios = groups.flatMap((g) => (g.kind === 'scenario' ? g.items : []));
  const scenarioLines = scenarios.flatMap((s) => [
    `- ${s.reference} — ${s.title} — ${translate(locale, 'assistantContext.requirement')}${colon(locale)}${s.requirement}`,
    ...(s.text.trim() ? s.text.split(/\r?\n/).map((line) => `  ${line}`) : []),
  ]);
  const rest = contents
    .filter((content) => content.place !== theme)
    .map((content) => {
      const name = `${content.place === OUTSIDE_THEMES ? '' : `${content.place}. `}${themeName(locale, content.place)}`;
      return `- ${name} — ${themeCountsLabel(locale, content) || translate(locale, 'theme.nothingYet')}`;
    });
  return [
    detail,
    ...(kinds.includes('scenario') ? [`## ${translate(locale, 'theme.section.scenario')}`, '', ...(scenarioLines.length ? scenarioLines : ['- —']), ''] : []),
    `## ${translate(locale, 'assistantContext.restByTheme')}`,
    '',
    ...rest,
    '',
  ].join('\n');
}

/** De 1 à 3 questions par tour (AO36). */
export const MAX_QUESTIONS_PER_TURN = 3;

/** Au plus 5 tours par séance (AO36). */
export const MAX_QUESTIONING_TURNS = 5;

/** Longueur maximale d'une réponse du BA (décision du 21.12.2026). */
export const MAX_ANSWER_LENGTH = 2_000;

/**
 * Étape d'une séance dans la file : un tour de questions, ou sa conclusion (AO40).
 * Un tour où l'assistant décide de conclure devient la conclusion (AO36).
 */
export const QUESTIONING_TURN_KINDS = ['turn', 'conclusion'] as const;
export type QuestioningTurnKind = (typeof QUESTIONING_TURN_KINDS)[number];

/** Qui a voulu la conclusion : le BA, « Conclure maintenant », ou l'assistant (AO36, AO55). */
export type ConclusionDecider = 'author' | 'assistant';

/** Tour ou conclusion d'une séance, tel que son auteur le voit (AO35, AO36). */
export interface QuestioningTurnDto {
  kind: QuestioningTurnKind;
  number: number;
  status: AssistantRequestStatus;
  /** Null tant que l'assistant n'a pas répondu, ou s'il n'a pas pu. */
  questions: string[] | null;
  /** Une par question, null si laissée sans réponse ; null tant que le BA n'a rien envoyé. */
  answers: (string | null)[] | null;
  failureReason: AssistantFailureReason | null;
  cancellationReason: AssistantCancellationReason | null;
  openedAt: string | null;
  /** En attente alors qu'Ollama est injoignable : il partira à son retour (AO5). */
  assistantUnavailable: boolean;
}

/** Une séance est ouverte, puis conclue ou abandonnée (AO41, AO44). */
export const QUESTIONING_SESSION_STATUSES = ['open', 'concluded', 'abandoned'] as const;
export type QuestioningSessionStatus = (typeof QUESTIONING_SESSION_STATUSES)[number];

/**
 * Conclusion d'une séance (AO44) : la synthèse, les propositions avec les choix de
 * l'auteur, visibles de lui seul (AO28), et la note de séance, null si elle a été effacée (AO48).
 */
export interface SessionConclusionDto extends ProposalListDto {
  synthesis: string;
  note: string | null;
}

export interface QuestioningSessionDto {
  id: string;
  initiativeId: string;
  theme: ThemeNumber;
  status: QuestioningSessionStatus;
  /** Faux : l'initiative est archivée ou l'auteur n'en est plus contributeur ; lecture, abandon et effacement seulement (AO43). */
  writable: boolean;
  /** Du premier au dernier ; la conclusion, demandée ou reçue, est la dernière. */
  turns: QuestioningTurnDto[];
  /** Null tant que la séance n'est pas conclue. */
  conclusion: SessionConclusionDto | null;
}

/** Séance ouverte de l'auteur sur l'initiative (AO34 : une seule), null s'il n'en a pas. */
export interface OpenQuestioningSessionDto {
  session: QuestioningSessionDto | null;
}

/** Séance conclue ou abandonnée, dans la liste « Mes séances » de l'écran de son thème (décisions du 25.12.2026). */
export interface EndedSessionDto {
  id: string;
  theme: ThemeNumber;
  status: Exclude<QuestioningSessionStatus, 'open'>;
  /** ISO. */
  endedAt: string;
}

/**
 * Où en est la séance : `waiting`, le tour ou la conclusion est en file ou en cours ;
 * `answering`, le BA peut répondre ; `concludeOnly`, 5e tour, il ne reste que la
 * conclusion (AO36) ; `concluded`, plus aucun tour (AO44) ; `stopped`, le dernier
 * tour, ou la conclusion, a échoué ou a été annulé, ses droits perdus : « Renvoyer »
 * le remet en file, ou le BA conclut à la place du tour (AO42, AO43).
 */
export type QuestioningStep = 'waiting' | 'answering' | 'concludeOnly' | 'concluded' | 'stopped';

export function questioningStep(turns: readonly Pick<QuestioningTurnDto, 'kind' | 'number' | 'status'>[]): QuestioningStep {
  const current = turns.at(-1);
  if (!current || !isFinalStatus(current.status)) return 'waiting';
  if (current.status !== 'answered') return 'stopped';
  if (current.kind === 'conclusion') return 'concluded';
  return current.number >= MAX_QUESTIONING_TURNS ? 'concludeOnly' : 'answering';
}

/** Le bouton d'un thème devient « Reprendre la séance » si la séance ouverte porte sur lui (AO34). */
export const resumesSession = (session: Pick<QuestioningSessionDto, 'theme'> | null, theme: ThemeNumber): boolean =>
  session?.theme === theme;

/** Lancer une séance : sur un thème de 1 à 8 (AO33), dans la langue de l'auteur (AO39). */
export const startQuestioningSchema = z.object({
  theme: z.number().refine(isThemeNumber),
  locale: z.enum(LOCALES),
});
export type StartQuestioningInput = z.input<typeof startQuestioningSchema>;
export type StartQuestioning = z.output<typeof startQuestioningSchema>;

/** Réponses au tour affiché ; vide ou blanche, une réponse est « sans réponse » (AO36). */
const answersSchema = (lastTurn: number) =>
  z.object({
    turn: z.number().int().min(1).max(lastTurn),
    answers: z
      .array(
        z
          .string()
          .transform((answer) => answer.trim())
          .refine((answer) => questionLength(answer) <= MAX_ANSWER_LENGTH)
          .transform((answer) => answer || null)
          .nullable(),
      )
      .min(1)
      .max(MAX_QUESTIONS_PER_TURN),
    locale: z.enum(LOCALES),
  });

/** Répondre au tour affiché, et demander le suivant : pas au 5e (AO36). */
export const sendAnswersSchema = answersSchema(MAX_QUESTIONING_TURNS - 1);
export type SendAnswersInput = z.input<typeof sendAnswersSchema>;
export type SendAnswers = z.output<typeof sendAnswersSchema>;

/** « Conclure maintenant » : les réponses en cours sont envoyées avec la demande, à tout tour (AO36). */
export const concludeSessionSchema = answersSchema(MAX_QUESTIONING_TURNS);

/**
 * « Renvoyer » : les mêmes réponses, ou la même demande de conclusion, dans la langue
 * du moment (AO39, AO42). `conclude` : « Conclure maintenant » à la place du tour
 * arrêté, sur les réponses déjà données (AO36, AO42).
 */
export const resendTurnSchema = z.object({ locale: z.enum(LOCALES), conclude: z.boolean().default(false) });
export type ResendTurnInput = z.input<typeof resendTurnSchema>;
export type ResendTurn = z.output<typeof resendTurnSchema>;

/** Séance arrêtée : « Conclure maintenant » à côté de « Renvoyer », sauf si c'est la conclusion qu'il redemande (AO42). */
export const concludesInstead = (stopped: Pick<QuestioningTurnDto, 'kind'>): boolean => stopped.kind === 'turn';

/** Raisons d'échec d'un tour, parmi celles d'une demande (AO5, AO6). */
export type QuestioningFailureReason = Extract<AssistantFailureReason, 'timeout' | 'unavailable' | 'noAnswer' | 'dataTooLarge'>;

/** Refus propre à une séance : le tour affiché a déjà reçu ses réponses, dans un autre onglet par exemple. */
export const NOT_CURRENT_TURN = 'notCurrentTurn';

/** Tour terminé : les questions de l'assistant et la réponse du BA à chacune, null si laissée sans réponse (AO36). */
export interface AnsweredTurn {
  questions: readonly string[];
  answers: readonly (string | null)[];
}

const answersText = ({ questions, answers }: AnsweredTurn): string =>
  `Réponses du BA au tour précédent :\n${questions.map((q, i) => `${i + 1}. ${q}\n   Réponse : ${answers[i] ?? 'Sans réponse'}`).join('\n')}`;

/** Ce qui est envoyé à chaque étape d'une séance, tour ou conclusion (AO38). */
export interface QuestioningConversation {
  locale: Locale;
  /** Partie commune et partie du thème (sessionGuideText). */
  guide: string;
  theme: ThemeNumber;
  data: string;
  /** Notes des séances précédentes de ce BA sur cette initiative, de la plus ancienne à la plus récente (AO47). */
  notes: readonly string[];
  history: readonly AnsweredTurn[];
}

/** Toutes les notes gardées (AO47), chacune dans ses balises : une note tient sur plusieurs lignes. */
const notesText = (notes: readonly string[]): string => {
  const title = 'Notes de vos séances précédentes avec ce BA sur cette initiative';
  return notes.length === 0 ? `${title} : aucune.` : `${title} :\n${notes.map((note) => `<note>\n${note}\n</note>`).join('\n')}`;
};

const turnInstruction = (locale: Locale, turn: number): string =>
  `Posez les questions du tour ${turn}.

Répondez uniquement par un objet JSON, rédigé en ${ANSWER_LANGUAGE[locale]} : questions, de 1 à ${MAX_QUESTIONS_PER_TURN} questions au BA ; conclude, true si vous avez assez d'éléments pour conclure dès maintenant (questions vide dans ce cas).`;

/**
 * Le guide en instructions système, puis les données, les notes de séance,
 * l'historique et les dernières réponses, suivies de `lastInstruction` (AO38). Le
 * début du message reste le même d'une étape à l'autre, tant que l'initiative ne
 * change pas : Ollama garde son cache (point de vigilance 4). En français comme le
 * guide (AO50) ; seule la langue de la réponse change (AO39).
 */
function sessionMessages({ locale, guide, theme, data, notes, history }: QuestioningConversation, lastInstruction: string): ChatMessage[] {
  const instruction = (index: number) => (index === history.length ? lastInstruction : turnInstruction(locale, index + 1));
  const opening = `<donnees>
${data}
</donnees>

${notesText(notes)}

Thème de la séance : ${theme} — ${themeName('fr', theme)}.`;
  return [
    { role: 'system', content: directCallInstructions(locale, guide) },
    { role: 'user', content: `${opening}\n\n${instruction(0)}` },
    ...history.flatMap((turn, index): ChatMessage[] => [
      { role: 'assistant', content: JSON.stringify({ questions: turn.questions, conclude: false }) },
      { role: 'user', content: `${answersText(turn)}\n\n${instruction(index + 1)}` },
    ]),
  ];
}

/** Ce qui est envoyé au modèle pour le tour suivant `history` (AO36, AO38). */
export function questioningTurnRequest(conversation: QuestioningConversation): { messages: ChatMessage[]; format: JsonSchema } {
  return {
    messages: sessionMessages(conversation, turnInstruction(conversation.locale, conversation.history.length + 1)),
    format: objectSchema({ questions: { type: 'array', items: stringSchema, maxItems: MAX_QUESTIONS_PER_TURN }, conclude: { type: 'boolean' } }),
  };
}

/** Ce que la conclusion ne repropose pas (AO38). */
export interface ConclusionExclusions {
  /** Propositions de l'avis d'orientation en cours, avec le choix fait sur chacune ; vide sans avis. */
  advice: readonly (RejectedProposal & { choice: ProposalChoice })[];
  /** Liste des écartées de l'initiative (AO31). */
  rejectedInInitiative: readonly RejectedProposal[];
  /** Écartées par ce BA dans ses séances sur cette initiative (AO32). */
  rejectedByAuthor: readonly RejectedProposal[];
}

const CHOICE_LABEL = { retained: 'retenue', rejected: 'écartée', pending: 'en attente' } as const;

/**
 * Ce qui est envoyé au modèle pour conclure (AO38) : le message d'un tour, puis les
 * propositions à ne pas reproposer, puis la forme attendue (ticket 12).
 */
export function questioningConclusionRequest({
  excluded,
  reading,
  ...conversation
}: QuestioningConversation & { excluded: ConclusionExclusions; reading: ProposalReading }): { messages: ChatMessage[]; format: JsonSchema } {
  const lists = [
    excludedProposalsText(
      "Propositions de l'avis d'orientation en cours",
      excluded.advice.map(({ kind, title, choice }) => ({ kind, title, note: CHOICE_LABEL[choice ?? 'pending'] })),
    ),
    excludedProposalsText("Propositions écartées par les membres de l'initiative", excluded.rejectedInInitiative),
    excludedProposalsText('Propositions écartées par ce BA dans ses séances', excluded.rejectedByAuthor),
  ].join('');
  const instruction = `Concluez la séance.

${lists}Répondez uniquement par un objet JSON de cette forme, rédigé en ${ANSWER_LANGUAGE[conversation.locale]} :
- synthesis : la synthèse de la séance ;
- proposals : ${proposalsInstruction('cette conclusion')} ;
- session_note : la note de séance.`;
  return {
    messages: sessionMessages(conversation, instruction),
    format: objectSchema({
      synthesis: stringSchema,
      proposals: { type: 'array', items: proposalSchema(reading) },
      session_note: stringSchema,
    }),
  };
}

/** Objet JSON de la réponse, null si elle n'en est pas un. */
function answerRecord(text: string): Record<string, unknown> | null {
  try {
    const raw: unknown = JSON.parse(text);
    return isRecord(raw) ? raw : null;
  } catch {
    return null;
  }
}

/**
 * Questions d'un tour, lues dans la réponse du modèle, ou sa décision de conclure
 * (AO36) ; null si elle n'a pas la forme attendue : « l'assistant n'a pas pu répondre » (AO5).
 */
export function parseTurnAnswer(text: string): string[] | 'conclude' | null {
  const raw = answerRecord(text);
  if (raw?.conclude === true) return 'conclude';
  if (!raw || !Array.isArray(raw.questions)) return null;
  const questions = raw.questions.map(textOf).filter(Boolean);
  return questions.length >= 1 && questions.length <= MAX_QUESTIONS_PER_TURN ? questions : null;
}

/** Ce qu'ACTA garde de la conclusion (AO44, AO46). */
export interface SessionConclusion {
  synthesis: string;
  proposals: AssistantProposal[];
  /** Null si l'assistant n'a rien noté. */
  note: string | null;
}

/** Conclusion lue dans la réponse du modèle, propositions nettoyées (AO23, AO24) ; null si elle est inexploitable (AO5). */
export function parseConclusion(text: string, reading: ProposalReading): SessionConclusion | null {
  const raw = answerRecord(text);
  const synthesis = textOf(raw?.synthesis);
  if (!raw || !synthesis || !Array.isArray(raw.proposals)) return null;
  return { synthesis, proposals: parseProposals(raw.proposals, reading), note: textOf(raw.session_note) || null };
}
