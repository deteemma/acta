// Administration de l'assistant (carte « assistant », ticket 21 ; spécification
// AS32 à AS34) : bornes des quatre paramètres et synthèse des chiffres globaux.
// La base reproduit les bornes (contraintes de la migration 0038) et ne livre
// que des agrégats, jamais une demande (migration 0047).
import { z } from 'zod';
import {
  ASSISTANT_FAILURE_REASONS,
  ASSISTANT_MODES,
  ASSISTANT_REQUEST_STATUSES,
  ASSISTANT_USAGES,
  type AssistantFailureReason,
  type AssistantMode,
  type AssistantRequestStatus,
  type AssistantSettings,
  type AssistantUsage,
} from './assistant-requests.js';

export type AssistantSettingField = keyof AssistantSettings;

/** Ordre d'affichage des paramètres (AS32). */
export const ASSISTANT_SETTING_FIELDS = [
  'concurrency',
  'quickTimeoutMinutes',
  'thoroughTimeoutMinutes',
  'maxDataTokens',
] as const satisfies readonly AssistantSettingField[];

/** Bornes des paramètres (AS32), incluses. */
export const ASSISTANT_SETTINGS_BOUNDS: Record<AssistantSettingField, { min: number; max: number }> = {
  concurrency: { min: 1, max: 10 },
  quickTimeoutMinutes: { min: 5, max: 60 },
  thoroughTimeoutMinutes: { min: 10, max: 180 },
  maxDataTokens: { min: 2_000, max: 32_000 },
};

/**
 * Refus d'un réglage (AS32) : une valeur hors bornes (ou non entière), donnée
 * avec ses bornes par le message ; un délai approfondi inférieur au délai rapide.
 */
export type AssistantSettingsRefusal =
  | { kind: 'outOfBounds'; field: AssistantSettingField }
  | { kind: 'thoroughBelowQuick' };

const withinBounds = (field: AssistantSettingField, value: number): boolean =>
  Number.isInteger(value) && value >= ASSISTANT_SETTINGS_BOUNDS[field].min && value <= ASSISTANT_SETTINGS_BOUNDS[field].max;

/**
 * Refus d'un réglage, champ par champ ; vide s'il est acceptable. La comparaison
 * des deux délais n'est faite qu'entre deux délais valables.
 */
export function assistantSettingsRefusals(settings: AssistantSettings): AssistantSettingsRefusal[] {
  const refusals: AssistantSettingsRefusal[] = ASSISTANT_SETTING_FIELDS.filter(
    (field) => !withinBounds(field, settings[field]),
  ).map((field) => ({ kind: 'outOfBounds', field }));
  const timeoutsValid =
    withinBounds('quickTimeoutMinutes', settings.quickTimeoutMinutes) &&
    withinBounds('thoroughTimeoutMinutes', settings.thoroughTimeoutMinutes);
  if (timeoutsValid && settings.thoroughTimeoutMinutes < settings.quickTimeoutMinutes) {
    refusals.push({ kind: 'thoroughBelowQuick' });
  }
  return refusals;
}

const bounded = (field: AssistantSettingField) =>
  z.number().int().min(ASSISTANT_SETTINGS_BOUNDS[field].min).max(ASSISTANT_SETTINGS_BOUNDS[field].max);

/** Réglage des quatre paramètres par l'administrateur (AS32), ensemble. */
export const assistantSettingsInputSchema: z.ZodType<AssistantSettings> = z
  .object({
    concurrency: bounded('concurrency'),
    quickTimeoutMinutes: bounded('quickTimeoutMinutes'),
    thoroughTimeoutMinutes: bounded('thoroughTimeoutMinutes'),
    maxDataTokens: bounded('maxDataTokens'),
  })
  .refine((s) => s.thoroughTimeoutMinutes >= s.quickTimeoutMinutes, { path: ['thoroughTimeoutMinutes'] });

/**
 * Première période des chiffres (AS33) : les demandes créées depuis ce nombre de
 * jours. Transmis à la base (admin_assistant_statistics) et au libellé.
 */
export const ASSISTANT_STATISTICS_RECENT_DAYS = 30;

/**
 * Agrégat livré par la base (fonction admin_assistant_statistics, migration
 * 0047) : demandes conservées regroupées par période, statut, usage, mode et
 * raison d'échec, jamais par personne ni par initiative (AS34). Les durées sont
 * des sommes en secondes, sur les demandes passées En cours (attente) et sur
 * celles passées En cours puis terminées (traitement).
 */
export interface AssistantStatisticsGroup {
  /** Créées dans les 30 derniers jours. */
  recent: boolean;
  status: AssistantRequestStatus;
  usage: AssistantUsage;
  mode: AssistantMode;
  failureReason: AssistantFailureReason | null;
  requestCount: number;
  processedCount: number;
  processingSeconds: number;
  waitedCount: number;
  waitingSeconds: number;
}

/** Chiffres d'une période (AS33). Moyennes en secondes, arrondies ; null sans demande mesurée. */
export interface AssistantPeriodStatistics {
  total: number;
  byStatus: Record<AssistantRequestStatus, number>;
  byUsage: Record<AssistantUsage, number>;
  byMode: Record<AssistantMode, number>;
  /** Du passage En cours à la fin, par mode, sur les demandes Répondues seulement. */
  averageProcessingSeconds: Record<AssistantMode, number | null>;
  /** De la création au passage En cours. */
  averageWaitSeconds: number | null;
  failuresByReason: Record<AssistantFailureReason, number>;
}

/** Chiffres globaux de l'onglet « Assistant » de l'administration (AS33). */
export interface AssistantStatisticsDto {
  /** En ce moment : demandes En attente et En cours. */
  current: { pending: number; running: number };
  last30Days: AssistantPeriodStatistics;
  sinceStart: AssistantPeriodStatistics;
}

const zeros = <K extends string>(keys: readonly K[]) =>
  Object.fromEntries(keys.map((key) => [key, 0])) as Record<K, number>;
const average = (sum: number, count: number): number | null => (count === 0 ? null : Math.round(sum / count));

function periodStatistics(groups: readonly AssistantStatisticsGroup[]): AssistantPeriodStatistics {
  const byStatus = zeros(ASSISTANT_REQUEST_STATUSES);
  const byUsage = zeros(ASSISTANT_USAGES);
  const byMode = zeros(ASSISTANT_MODES);
  const failuresByReason = zeros(ASSISTANT_FAILURE_REASONS);
  const processing = { quick: { sum: 0, count: 0 }, thorough: { sum: 0, count: 0 } };
  const waiting = { sum: 0, count: 0 };
  let total = 0;
  for (const g of groups) {
    total += g.requestCount;
    byStatus[g.status] += g.requestCount;
    byUsage[g.usage] += g.requestCount;
    byMode[g.mode] += g.requestCount;
    if (g.status === 'failed' && g.failureReason) failuresByReason[g.failureReason] += g.requestCount;
    // Durée de traitement : demandes Répondues seulement (décision du 29.11.2026, ticket 21).
    if (g.status === 'answered') {
      processing[g.mode].sum += g.processingSeconds;
      processing[g.mode].count += g.processedCount;
    }
    waiting.sum += g.waitingSeconds;
    waiting.count += g.waitedCount;
  }
  return {
    total,
    byStatus,
    byUsage,
    byMode,
    averageProcessingSeconds: {
      quick: average(processing.quick.sum, processing.quick.count),
      thorough: average(processing.thorough.sum, processing.thorough.count),
    },
    averageWaitSeconds: average(waiting.sum, waiting.count),
    failuresByReason,
  };
}

/** Chiffres des deux périodes et du moment, à partir des agrégats de la base (AS33). */
export function assistantStatistics(groups: readonly AssistantStatisticsGroup[]): AssistantStatisticsDto {
  const sinceStart = periodStatistics(groups);
  return {
    current: { pending: sinceStart.byStatus.pending, running: sinceStart.byStatus.running },
    last30Days: periodStatistics(groups.filter((g) => g.recent)),
    sinceStart,
  };
}
