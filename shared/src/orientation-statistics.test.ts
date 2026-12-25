// Chiffres de l'avis d'orientation et des guides (AO54 à AO56), à partir des
// agrégats livrés par la base (migration 0068).
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { type OrientationAggregates, orientationStatistics } from './orientation-statistics.js';

const EMPTY: OrientationAggregates = { advice: [], lastNight: null, sessions: [], proposals: [] };
const NO_PROPOSAL = { retained: 0, rejected: 0, pending: 0 };

describe('avis d’orientation (AO54)', () => {
  test('sans aucun avis ni passage : des zéros, aucune durée, aucun passage', () => {
    const none = { produced: 0, failed: 0, averageSeconds: null };
    assert.deepEqual(orientationStatistics(EMPTY), { last30Days: none, sinceStart: none, lastNight: null, guides: [] });
  });

  test('les 30 derniers jours, et depuis le début (les deux périodes réunies)', () => {
    const { last30Days, sinceStart } = orientationStatistics({
      ...EMPTY,
      advice: [
        { recent: true, status: 'succeeded', adviceCount: 2, processingSeconds: 300 },
        { recent: true, status: 'failed', adviceCount: 1, processingSeconds: 1200 },
        { recent: false, status: 'succeeded', adviceCount: 1, processingSeconds: 101 },
      ],
    });
    assert.deepEqual(last30Days, { produced: 2, failed: 1, averageSeconds: 150 });
    // 401 s sur 3 avis produits ; un avis échoué n'entre pas dans la durée.
    assert.deepEqual(sinceStart, { produced: 3, failed: 1, averageSeconds: 134 });
  });

  test('le dernier passage de nuit est repris tel quel, encore en cours ou terminé', () => {
    const lastNight = { startedAt: '2026-12-25T01:00:00+00:00', endedAt: null, queuedCount: 10, treatedCount: 7, waitingCount: 5 };
    assert.deepEqual(orientationStatistics({ ...EMPTY, lastNight }).lastNight, lastNight);
  });
});

describe('guides de l’assistant (AO55)', () => {
  test('les séances d’un thème : par statut, tours en moyenne des séances conclues, conclusions demandées ou décidées', () => {
    const session = { guideVersion: '1.2', theme: 3 as const, decidedBy: null };
    const { guides } = orientationStatistics({
      ...EMPTY,
      sessions: [
        { ...session, status: 'open', sessionCount: 2, turnCount: 9 },
        { ...session, status: 'abandoned', sessionCount: 1, turnCount: 1 },
        { ...session, status: 'concluded', decidedBy: 'author', sessionCount: 2, turnCount: 5 },
        { ...session, status: 'concluded', decidedBy: 'assistant', sessionCount: 1, turnCount: 5 },
      ],
    });
    assert.equal(guides.length, 1);
    assert.deepEqual([guides[0]!.guide, guides[0]!.version, guides[0]!.theme], ['questioning', '1.2', 3]);
    assert.deepEqual(guides[0]!.sessions, {
      open: 2,
      abandoned: 1,
      concluded: 3,
      averageTurns: 3.3,
      concludedByAuthor: 2,
      concludedByAssistant: 1,
    });
  });

  test('aucune séance conclue : pas de moyenne', () => {
    const { guides } = orientationStatistics({
      ...EMPTY,
      sessions: [{ guideVersion: null, theme: 1, status: 'open', decidedBy: null, sessionCount: 1, turnCount: 0 }],
    });
    assert.equal(guides[0]!.version, null);
    assert.equal(guides[0]!.sessions!.averageTurns, null);
  });

  test('les propositions par sorte et par suite donnée ; aucune séance pour le guide de l’avis', () => {
    const proposal = { guide: 'orientation' as const, guideVersion: '1.1', theme: 4 as const };
    const { guides } = orientationStatistics({
      ...EMPTY,
      proposals: [
        { ...proposal, kind: 'risk', choice: 'retained', proposalCount: 2 },
        { ...proposal, kind: 'risk', choice: 'pending', proposalCount: 1 },
        { ...proposal, kind: 'action', choice: 'rejected', proposalCount: 4 },
      ],
    });
    assert.deepEqual(guides, [
      {
        guide: 'orientation',
        version: '1.1',
        theme: 4,
        sessions: null,
        proposals: {
          stakeholder: NO_PROPOSAL,
          need: NO_PROPOSAL,
          requirement: NO_PROPOSAL,
          question: NO_PROPOSAL,
          risk: { retained: 2, rejected: 0, pending: 1 },
          action: { retained: 0, rejected: 4, pending: 0 },
        },
      },
    ]);
  });

  test('séances et propositions du même guide, de la même version et du même thème sont réunies', () => {
    const { guides } = orientationStatistics({
      ...EMPTY,
      sessions: [{ guideVersion: '1.2', theme: 3, status: 'concluded', decidedBy: 'author', sessionCount: 1, turnCount: 2 }],
      proposals: [{ guide: 'questioning', guideVersion: '1.2', theme: 3, kind: 'need', choice: 'retained', proposalCount: 1 }],
    });
    assert.equal(guides.length, 1);
    assert.equal(guides[0]!.sessions!.concluded, 1);
    assert.equal(guides[0]!.proposals.need.retained, 1);
  });

  test('ordre : l’avis puis le questionnement ; la version la plus récente d’abord, la version non connue à la fin ; puis le thème', () => {
    const session = { status: 'open' as const, decidedBy: null, sessionCount: 1, turnCount: 0 };
    const { guides } = orientationStatistics({
      ...EMPTY,
      sessions: [
        { ...session, guideVersion: null, theme: 1 },
        { ...session, guideVersion: '1.2', theme: 5 },
        { ...session, guideVersion: '1.10', theme: 8 },
        { ...session, guideVersion: '1.10', theme: 2 },
      ],
      proposals: [{ guide: 'orientation', guideVersion: '1.1', theme: 4, kind: 'need', choice: 'pending', proposalCount: 1 }],
    });
    assert.deepEqual(
      guides.map((g) => [g.guide, g.version, g.theme]),
      [
        ['orientation', '1.1', 4],
        ['questioning', '1.10', 2],
        ['questioning', '1.10', 8],
        ['questioning', '1.2', 5],
        ['questioning', null, 1],
      ],
    );
  });
});
