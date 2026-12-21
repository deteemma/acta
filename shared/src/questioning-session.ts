// Séance de questionnement (spécification « L'assistant qui oriente le BA »,
// `.scratch/assistant-orientation/spec.md`, AO33 à AO40 ; ADR-0035) : ce que
// l'assistant reçoit à chaque tour, ce qu'ACTA garde de sa réponse, et où en est la séance.
import { z } from 'zod';
import { type AssistantContext, assistantContextText, type OptionalContextSection } from './assistant-context.js';
import { isRecord, type JsonSchema, objectSchema, stringSchema, textOf } from './assistant-proposals.js';
import {
  type AssistantCancellationReason,
  type AssistantFailureReason,
  type AssistantRequestStatus,
  isFinalStatus,
  questionLength,
} from './assistant-requests.js';
import { type Locale, LOCALES, translate } from './i18n.js';
import { ANSWER_LANGUAGE, type ChatMessage, directCallInstructions } from './orientation-advice.js';
import {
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
  const colon = locale === 'fr' ? ' : ' : ': ';
  const scenarios = groups.flatMap((g) => (g.kind === 'scenario' ? g.items : []));
  const scenarioLines = scenarios.flatMap((s) => [
    `- ${s.reference} — ${s.title} — ${translate(locale, 'assistantContext.requirement')}${colon}${s.requirement}`,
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

/** Tour d'une séance, tel que son auteur le voit (AO35, AO36). */
export interface QuestioningTurnDto {
  number: number;
  status: AssistantRequestStatus;
  /** Null tant que l'assistant n'a pas répondu, ou s'il n'a pas pu. */
  questions: string[] | null;
  /** Une par question, null si laissée sans réponse ; null tant que le BA n'a rien envoyé. */
  answers: (string | null)[] | null;
  failureReason: AssistantFailureReason | null;
  cancellationReason: AssistantCancellationReason | null;
  openedAt: string | null;
}

export interface QuestioningSessionDto {
  id: string;
  initiativeId: string;
  theme: ThemeNumber;
  /** Du premier au dernier. */
  turns: QuestioningTurnDto[];
}

/** Séance ouverte de l'auteur sur l'initiative (AO34 : une seule), null s'il n'en a pas. */
export interface OpenQuestioningSessionDto {
  session: QuestioningSessionDto | null;
}

/**
 * Où en est la séance : `waiting`, le tour est en file ou en cours ; `answering`, le
 * BA peut répondre ; `concludeOnly`, 5e tour, il ne reste que la conclusion (AO36) ;
 * `stopped`, le dernier tour a échoué ou a été annulé.
 */
export type QuestioningStep = 'waiting' | 'answering' | 'concludeOnly' | 'stopped';

export function questioningStep(turns: readonly Pick<QuestioningTurnDto, 'number' | 'status'>[]): QuestioningStep {
  const current = turns.at(-1);
  if (!current || !isFinalStatus(current.status)) return 'waiting';
  if (current.status !== 'answered') return 'stopped';
  return current.number >= MAX_QUESTIONING_TURNS ? 'concludeOnly' : 'answering';
}

/** Le bouton d'un thème devient « Reprendre la séance » si la séance ouverte porte sur lui (AO34). */
export const resumesSession = (session: Pick<QuestioningSessionDto, 'theme'> | null, theme: ThemeNumber): boolean =>
  session?.theme === theme;

/** Lancer une séance : sur un thème de 1 à 8 (AO33), dans la langue de l'auteur (AO39). */
export const startQuestioningSchema = z.object({
  theme: z.number().int().min(1).max(8).transform((n) => n as ThemeNumber),
  locale: z.enum(LOCALES),
});
export type StartQuestioningInput = z.input<typeof startQuestioningSchema>;
export type StartQuestioning = z.output<typeof startQuestioningSchema>;

/** Répondre au tour affiché, et demander le suivant ; vide ou blanche, une réponse est « sans réponse » (AO36). */
export const sendAnswersSchema = z.object({
  turn: z.number().int().min(1).max(MAX_QUESTIONING_TURNS - 1),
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
export type SendAnswersInput = z.input<typeof sendAnswersSchema>;
export type SendAnswers = z.output<typeof sendAnswersSchema>;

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

/**
 * Ce qui est envoyé au modèle pour le tour suivant `history` (AO38) : le guide en
 * instructions système, puis les données, les notes de séance, l'historique et les
 * dernières réponses. Le début du message reste le même d'un tour à l'autre, tant
 * que l'initiative ne change pas : Ollama garde son cache (point de vigilance 4).
 * En français comme le guide (AO50) ; seule la langue de la réponse change (AO39).
 */
export function questioningTurnRequest({
  locale,
  guide,
  theme,
  data,
  history,
}: {
  locale: Locale;
  /** Partie commune et partie du thème (sessionGuideText). */
  guide: string;
  theme: ThemeNumber;
  data: string;
  history: readonly AnsweredTurn[];
}): { messages: ChatMessage[]; format: JsonSchema } {
  // Notes vides jusqu'au ticket 19 (AO46, AO47).
  const opening = `<donnees>
${data}
</donnees>

Notes de vos séances précédentes avec ce BA sur cette initiative : aucune.

Thème de la séance : ${theme} — ${themeName('fr', theme)}.`;
  const ask = (turn: number) =>
    `Posez les questions du tour ${turn}.

Répondez uniquement par un objet JSON, rédigé en ${ANSWER_LANGUAGE[locale]} : questions, de 1 à ${MAX_QUESTIONS_PER_TURN} questions au BA.`;
  const messages: ChatMessage[] = [
    { role: 'system', content: directCallInstructions(locale, guide) },
    { role: 'user', content: `${opening}\n\n${ask(1)}` },
  ];
  history.forEach((turn, index) => {
    messages.push(
      { role: 'assistant', content: JSON.stringify({ questions: turn.questions }) },
      { role: 'user', content: `${answersText(turn)}\n\n${ask(index + 2)}` },
    );
  });
  return {
    messages,
    format: objectSchema({ questions: { type: 'array', items: stringSchema, minItems: 1, maxItems: MAX_QUESTIONS_PER_TURN } }),
  };
}

/**
 * Questions d'un tour, lues dans la réponse du modèle ; null si elle n'a pas la
 * forme attendue : « l'assistant n'a pas pu répondre » (AO5).
 */
export function parseTurnAnswer(text: string): string[] | null {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return null;
  }
  if (!isRecord(raw) || !Array.isArray(raw.questions)) return null;
  const questions = raw.questions.map(textOf).filter(Boolean);
  return questions.length >= 1 && questions.length <= MAX_QUESTIONS_PER_TURN ? questions : null;
}
