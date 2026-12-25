// Chiffres de l'avis d'orientation et des guides de l'assistant, pour
// l'administrateur (spécification « L'assistant qui oriente le BA », AO54 à AO56 ;
// ADR-0034, point 6). La base ne livre que des agrégats (fonction
// admin_orientation_statistics, migration 0068) : jamais une personne, une
// initiative ni un contenu.
import { PROPOSAL_KINDS, type ProposalKind } from './assistant-proposals.js';
import type { ConclusionDecider, QuestioningSessionStatus } from './questioning-session.js';
import type { ThemeNumber } from './themes.js';

/** Les deux guides de l'assistant (AO49), dans l'ordre d'affichage. */
export const ASSISTANT_GUIDES = ['orientation', 'questioning'] as const;
export type AssistantGuideName = (typeof ASSISTANT_GUIDES)[number];

/** Suite donnée à une proposition ; « en attente » : encore retenable (décision du 25.12.2026). */
export const PROPOSAL_OUTCOMES = ['retained', 'rejected', 'pending'] as const;
export type ProposalOutcome = (typeof PROPOSAL_OUTCOMES)[number];

/** Dernier passage de nuit (AO54) ; null pour `endedAt` tant qu'un de ses avis attend ou se fait (décision du 25.12.2026). */
export interface LastNight {
  startedAt: string;
  endedAt: string | null;
  /** Avis mis en file par ce passage, un par initiative. */
  queuedCount: number;
  /** Avis réussis ou définitivement échoués. */
  treatedCount: number;
  /** Avis pas encore terminés, de tous les passages : un avis en retard reste compté dans son passage d'origine. */
  waitingCount: number;
}

/** Agrégats livrés par la base (AO56). */
export interface OrientationAggregates {
  /** Avis terminés ; `recent` : mis en file dans les 30 derniers jours. Durée de la lecture à la fin. */
  advice: { recent: boolean; status: 'succeeded' | 'failed'; adviceCount: number; processingSeconds: number }[];
  lastNight: LastNight | null;
  /**
   * Séances conservées, sous la version du dernier tour (ou de la conclusion)
   * abouti ; null si aucun ne l'est (décisions du 25.12.2026). `turnCount` : tours
   * répondus par l'assistant, sans la conclusion.
   */
  sessions: {
    guideVersion: string | null;
    theme: ThemeNumber;
    status: QuestioningSessionStatus;
    /** Qui a voulu la conclusion ; null pour une séance non conclue. */
    decidedBy: ConclusionDecider | null;
    sessionCount: number;
    turnCount: number;
  }[];
  proposals: {
    guide: AssistantGuideName;
    guideVersion: string;
    theme: ThemeNumber;
    kind: ProposalKind;
    choice: ProposalOutcome;
    proposalCount: number;
  }[];
}

/** Avis d'orientation d'une période ; moyenne en secondes, sur les avis produits seulement, null s'il n'y en a pas. */
export interface AdvicePeriodStatistics {
  produced: number;
  failed: number;
  averageSeconds: number | null;
}

export interface SessionStatistics extends Record<QuestioningSessionStatus, number> {
  /** Tours en moyenne des séances conclues (décision du 25.12.2026), au dixième ; null s'il n'y en a pas. */
  averageTurns: number | null;
  concludedByAuthor: number;
  concludedByAssistant: number;
}

/** Une version d'un guide, pour un thème (AO55). */
export interface GuideStatistics {
  guide: AssistantGuideName;
  /** Null : séances dont aucun tour n'a encore abouti. */
  version: string | null;
  theme: ThemeNumber;
  /** Null pour le guide de l'avis d'orientation, qui n'a pas de séance. */
  sessions: SessionStatistics | null;
  proposals: Record<ProposalKind, Record<ProposalOutcome, number>>;
}

/** Chiffres de l'avis d'orientation et des guides (AO54, AO55). */
export interface OrientationStatisticsDto {
  last30Days: AdvicePeriodStatistics;
  sinceStart: AdvicePeriodStatistics;
  /** Null avant le premier passage. */
  lastNight: LastNight | null;
  guides: GuideStatistics[];
}

function adviceStatistics(groups: OrientationAggregates['advice']): AdvicePeriodStatistics {
  const total = { succeeded: 0, failed: 0 };
  let seconds = 0;
  for (const group of groups) {
    total[group.status] += group.adviceCount;
    if (group.status === 'succeeded') seconds += group.processingSeconds;
  }
  return {
    produced: total.succeeded,
    failed: total.failed,
    averageSeconds: total.succeeded === 0 ? null : Math.round(seconds / total.succeeded),
  };
}

function sessionStatistics(groups: OrientationAggregates['sessions']): SessionStatistics {
  const byStatus = { open: 0, abandoned: 0, concluded: 0 };
  const byDecider = { author: 0, assistant: 0 };
  let concludedTurns = 0;
  for (const group of groups) {
    byStatus[group.status] += group.sessionCount;
    if (group.decidedBy) byDecider[group.decidedBy] += group.sessionCount;
    if (group.status === 'concluded') concludedTurns += group.turnCount;
  }
  return {
    ...byStatus,
    averageTurns: byStatus.concluded === 0 ? null : Math.round((concludedTurns / byStatus.concluded) * 10) / 10,
    concludedByAuthor: byDecider.author,
    concludedByAssistant: byDecider.assistant,
  };
}

function proposalStatistics(groups: OrientationAggregates['proposals']): GuideStatistics['proposals'] {
  const byKind = Object.fromEntries(PROPOSAL_KINDS.map((kind) => [kind, { retained: 0, rejected: 0, pending: 0 }])) as GuideStatistics['proposals'];
  for (const { kind, choice, proposalCount } of groups) byKind[kind][choice] += proposalCount;
  return byKind;
}

/** La plus récente d'abord (1.10 avant 1.2) ; la version non connue à la fin. */
function compareVersions(a: string | null, b: string | null): number {
  if (a === null || b === null) return Number(a === null) - Number(b === null);
  return b.localeCompare(a, 'fr', { numeric: true });
}

function guideStatistics({ sessions, proposals }: OrientationAggregates): GuideStatistics[] {
  const tagged = sessions.map((session) => ({ ...session, guide: 'questioning' as const }));
  const keyOf = (g: { guide: AssistantGuideName; guideVersion: string | null; theme: ThemeNumber }) => JSON.stringify([g.guide, g.guideVersion, g.theme]);
  const groups = new Map([...tagged, ...proposals].map((g) => [keyOf(g), { guide: g.guide, version: g.guideVersion, theme: g.theme }]));
  return [...groups]
    .map(([key, group]) => ({
      ...group,
      sessions: group.guide === 'questioning' ? sessionStatistics(tagged.filter((s) => keyOf(s) === key)) : null,
      proposals: proposalStatistics(proposals.filter((p) => keyOf(p) === key)),
    }))
    .sort(
      (a, b) =>
        ASSISTANT_GUIDES.indexOf(a.guide) - ASSISTANT_GUIDES.indexOf(b.guide) || compareVersions(a.version, b.version) || a.theme - b.theme,
    );
}

/** Chiffres de l'administrateur, à partir des agrégats de la base (AO54, AO55). */
export function orientationStatistics(aggregates: OrientationAggregates): OrientationStatisticsDto {
  return {
    last30Days: adviceStatistics(aggregates.advice.filter((group) => group.recent)),
    sinceStart: adviceStatistics(aggregates.advice),
    lastNight: aggregates.lastNight,
    guides: guideStatistics(aggregates),
  };
}
