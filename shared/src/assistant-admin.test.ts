import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type AssistantStatisticsGroup,
  assistantSettingsInputSchema,
  assistantSettingsRefusals,
  assistantStatistics,
} from './index.js';

const defaults = { concurrency: 1, quickTimeoutMinutes: 20, thoroughTimeoutMinutes: 60, maxDataTokens: 16_000 };

test('paramètres de l’assistant : les valeurs de départ et les bornes sont acceptées (AS32)', () => {
  assert.deepEqual(assistantSettingsRefusals(defaults), []);
  const low = { concurrency: 1, quickTimeoutMinutes: 5, thoroughTimeoutMinutes: 10, maxDataTokens: 2_000 };
  const high = { concurrency: 10, quickTimeoutMinutes: 60, thoroughTimeoutMinutes: 180, maxDataTokens: 32_000 };
  assert.deepEqual(assistantSettingsRefusals(low), []);
  assert.deepEqual(assistantSettingsRefusals(high), []);
  assert.equal(assistantSettingsInputSchema.safeParse(high).success, true);
});

test('paramètres de l’assistant : une valeur hors bornes, non entière ou absente est refusée, champ par champ (AS32)', () => {
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, concurrency: 0 }), [{ kind: 'outOfBounds', field: 'concurrency' }]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, concurrency: 11 }), [{ kind: 'outOfBounds', field: 'concurrency' }]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, quickTimeoutMinutes: 4 }), [
    { kind: 'outOfBounds', field: 'quickTimeoutMinutes' },
  ]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, thoroughTimeoutMinutes: 181 }), [
    { kind: 'outOfBounds', field: 'thoroughTimeoutMinutes' },
  ]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, maxDataTokens: 1_999 }), [
    { kind: 'outOfBounds', field: 'maxDataTokens' },
  ]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, maxDataTokens: 16_000.5 }), [
    { kind: 'outOfBounds', field: 'maxDataTokens' },
  ]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, concurrency: Number.NaN }), [
    { kind: 'outOfBounds', field: 'concurrency' },
  ]);
  for (const body of [{ ...defaults, concurrency: 0 }, { ...defaults, concurrency: '2' }, { concurrency: 2 }]) {
    assert.equal(assistantSettingsInputSchema.safeParse(body).success, false, JSON.stringify(body));
  }
});

test('paramètres de l’assistant : délai approfondi jamais inférieur au délai rapide ; égal, accepté (AS32)', () => {
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, quickTimeoutMinutes: 30, thoroughTimeoutMinutes: 20 }), [
    { kind: 'thoroughBelowQuick' },
  ]);
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, quickTimeoutMinutes: 30, thoroughTimeoutMinutes: 30 }), []);
  assert.equal(
    assistantSettingsInputSchema.safeParse({ ...defaults, quickTimeoutMinutes: 30, thoroughTimeoutMinutes: 20 }).success,
    false,
  );
  // Un délai hors bornes est signalé seul : la comparaison n'a de sens qu'entre deux délais valables.
  assert.deepEqual(assistantSettingsRefusals({ ...defaults, quickTimeoutMinutes: 61, thoroughTimeoutMinutes: 20 }), [
    { kind: 'outOfBounds', field: 'quickTimeoutMinutes' },
  ]);
});

const group = (over: Partial<AssistantStatisticsGroup>): AssistantStatisticsGroup => ({
  recent: true,
  status: 'answered',
  usage: 'status_review',
  mode: 'quick',
  failureReason: null,
  requestCount: 1,
  processedCount: 1,
  processingSeconds: 0,
  waitedCount: 1,
  waitingSeconds: 0,
  ...over,
});

test('chiffres globaux : sans aucune demande, tout est à zéro et les moyennes sont absentes (AS33)', () => {
  const stats = assistantStatistics([]);
  assert.deepEqual(stats.current, { pending: 0, running: 0 });
  for (const period of [stats.last30Days, stats.sinceStart]) {
    assert.equal(period.total, 0);
    assert.deepEqual(period.byStatus, { pending: 0, running: 0, answered: 0, failed: 0, cancelled: 0 });
    assert.equal(period.byUsage.free_question, 0);
    assert.deepEqual(period.byMode, { quick: 0, thorough: 0 });
    assert.deepEqual(period.averageProcessingSeconds, { quick: null, thorough: null });
    assert.equal(period.averageWaitSeconds, null);
    assert.equal(period.failuresByReason.timeout, 0);
  }
});

test('chiffres globaux : 30 derniers jours et depuis le début, par statut, usage, mode et raison d’échec (AS33)', () => {
  const stats = assistantStatistics([
    // 30 derniers jours : 2 rapides répondues (60 s et 120 s de traitement, 10 s et 30 s d'attente).
    group({ requestCount: 2, processedCount: 2, processingSeconds: 180, waitedCount: 2, waitingSeconds: 40 }),
    // 30 derniers jours : 1 approfondie échouée pour délai dépassé (600 s), 1 en attente.
    group({
      status: 'failed',
      mode: 'thorough',
      usage: 'draft_gherkin',
      failureReason: 'timeout',
      processingSeconds: 600,
      waitingSeconds: 20,
    }),
    group({ status: 'pending', usage: 'free_question', processedCount: 0, waitedCount: 0 }),
    // Plus ancienne : 1 approfondie échouée, données trop volumineuses, jamais passée En cours.
    group({ recent: false, status: 'failed', mode: 'thorough', failureReason: 'dataTooLarge', processedCount: 0, waitedCount: 0 }),
  ]);
  assert.deepEqual(stats.current, { pending: 1, running: 0 });
  const recent = stats.last30Days;
  assert.equal(recent.total, 4);
  assert.deepEqual(recent.byStatus, { pending: 1, running: 0, answered: 2, failed: 1, cancelled: 0 });
  assert.equal(recent.byUsage.status_review, 2);
  assert.equal(recent.byUsage.draft_gherkin, 1);
  assert.equal(recent.byUsage.free_question, 1);
  assert.deepEqual(recent.byMode, { quick: 3, thorough: 1 });
  // Durée de traitement : demandes Répondues seulement (décision du 29.11.2026, ticket 21).
  assert.deepEqual(recent.averageProcessingSeconds, { quick: 90, thorough: null });
  assert.equal(recent.averageWaitSeconds, 20);
  assert.equal(recent.failuresByReason.timeout, 1);
  assert.equal(recent.failuresByReason.dataTooLarge, 0);
  const all = stats.sinceStart;
  assert.equal(all.total, 5);
  assert.deepEqual(all.byStatus, { pending: 1, running: 0, answered: 2, failed: 2, cancelled: 0 });
  assert.deepEqual(all.byMode, { quick: 3, thorough: 2 });
  assert.deepEqual(all.averageProcessingSeconds, { quick: 90, thorough: null });
  assert.equal(all.failuresByReason.dataTooLarge, 1);
});

test('chiffres globaux : durée de traitement des seules demandes Répondues, ni Échouées ni Annulées en cours (décision du 29.11.2026)', () => {
  const stats = assistantStatistics([
    group({ mode: 'thorough', processingSeconds: 300 }),
    group({ status: 'failed', mode: 'thorough', failureReason: 'timeout', processingSeconds: 3600 }),
    group({ status: 'cancelled', mode: 'thorough', processingSeconds: 60 }),
  ]);
  assert.equal(stats.sinceStart.averageProcessingSeconds.thorough, 300);
  // Les trois comptent toujours dans les nombres de demandes.
  assert.equal(stats.sinceStart.byMode.thorough, 3);
});

test('chiffres globaux : moyenne arrondie à la seconde (AS33)', () => {
  const stats = assistantStatistics([
    group({ requestCount: 3, processedCount: 3, processingSeconds: 100, waitedCount: 3, waitingSeconds: 2 }),
  ]);
  assert.equal(stats.sinceStart.averageProcessingSeconds.quick, 33);
  assert.equal(stats.sinceStart.averageWaitSeconds, 1);
});

test('chiffres globaux : en ce moment, demandes En attente et En cours, quelle que soit leur date (AS33)', () => {
  const stats = assistantStatistics([
    group({ recent: false, status: 'running', requestCount: 2, processedCount: 0 }),
    group({ status: 'pending', requestCount: 3, processedCount: 0, waitedCount: 0 }),
  ]);
  assert.deepEqual(stats.current, { pending: 3, running: 2 });
});
