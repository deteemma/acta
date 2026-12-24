// Propositions de l'assistant : propositions liées, préremplissage du formulaire
// de création (spécification « L'assistant qui oriente le BA », AO24 à AO26 ;
// ticket 01, points 6 et 9). Valeurs attendues : la spécification et le ticket 16.
import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import {
  type AssistantProposal,
  canRejectProposal,
  canRetainProposal,
  PROPOSAL_KINDS,
  parseProposals,
  pendingCitation,
  proposalPrefill,
  type ProposalReading,
  rejectRefusal,
  retainRefusal,
  type RetainedProposalDto,
} from './assistant-proposals.js';
import { can, INITIATIVE_ROLES } from './roles.js';

const READING: ProposalReading = {
  taskIds: ['4.1'],
  techniqueIds: [],
  suggestedActions: [],
  stakeholders: [{ id: 's1', name: 'Service comptable' }],
  needs: [{ id: 'n1', reference: 'DNF-BE-002' }],
  requirements: [{ id: 'r1', reference: 'DNF-EX-004' }],
};
const common = { text: 'Texte', justification: 'Raison' };

describe('propositions liées (AO25)', () => {
  test('une proposition cite une autre proposition du même avis par son titre, après les éléments existants', () => {
    const proposals = parseProposals(
      [
        { kind: 'stakeholder', ...common, title: 'x', name: 'Service juridique', roles: [], influence: 'high', interest: 'high' },
        { kind: 'need', ...common, title: 'Conformité RGPD', nature: 'problem', origin_stakeholders: ['service juridique', 'Service comptable'] },
        {
          kind: 'requirement',
          ...common,
          title: 'Registre des traitements',
          requirement_type: 'business',
          needs: ['Conformité RGPD', 'DNF-BE-002'],
          parent_requirement: 'Exigence mère',
          sources: ['Service juridique'],
        },
        { kind: 'requirement', ...common, title: 'Exigence mère', requirement_type: 'business', needs: [], sources: [] },
        { kind: 'question', ...common, title: 'Quels délais ?', questioned_stakeholders: ['Service juridique'] },
      ],
      READING,
    );
    assert.deepEqual(proposals[1], {
      kind: 'need',
      ...common,
      title: 'Conformité RGPD',
      nature: 'problem',
      stakeholderIds: ['s1'],
      stakeholderProposals: [0],
    });
    assert.deepEqual(proposals[2], {
      kind: 'requirement',
      ...common,
      title: 'Registre des traitements',
      type: 'business',
      needIds: ['n1'],
      needProposals: [1],
      parentId: null,
      parentProposal: 3,
      stakeholderIds: [],
      stakeholderProposals: [0],
    });
    assert.deepEqual(proposals[4], { kind: 'question', ...common, title: 'Quels délais ?', stakeholderIds: [], stakeholderProposals: [0] });
  });

  test('jamais elle-même, ni une proposition d’une autre sorte, ni une proposition retirée (AO23, AO24)', () => {
    const proposals = parseProposals(
      [
        { kind: 'question', ...common, title: 'Service juridique', questioned_stakeholders: ['Service juridique'] },
        { kind: 'stakeholder', ...common, title: 'Sans nom', roles: [] },
        { kind: 'requirement', ...common, title: 'Seule', requirement_type: 'business', needs: [], sources: [], parent_requirement: 'Seule' },
      ],
      READING,
    );
    assert.deepEqual(proposals[0], { kind: 'question', ...common, title: 'Service juridique', stakeholderIds: [] });
    assert.equal(proposals[1]!.title, 'Sans nom');
    assert.deepEqual(proposals[2], {
      kind: 'requirement',
      ...common,
      title: 'Seule',
      type: 'business',
      needIds: [],
      parentId: null,
      stakeholderIds: [],
    });
  });
});

describe('qui écarte ou revient sur ce choix (AO29, AO57) : le même droit que pour retenir', () => {
  test('propriétaire ou contributeur, les six sortes, sur une initiative non archivée', () => {
    for (const kind of PROPOSAL_KINDS) {
      assert.equal(canRejectProposal('owner', kind, { archived: false }), true, kind);
      assert.equal(canRejectProposal('contributor', kind, { archived: false }), true, kind);
      assert.equal(canRejectProposal('owner', kind, { archived: true }), false, kind);
    }
  });
  test('ni un lecteur, ni un non-membre', () => {
    for (const kind of PROPOSAL_KINDS) {
      assert.equal(canRejectProposal('reader', kind, { archived: false }), false, kind);
      assert.equal(canRejectProposal(null, kind, { archived: false }), false, kind);
    }
  });
  test('la route, commune aux six sortes, laisse passer exactement qui peut écarter une proposition', () => {
    for (const role of [...INITIATIVE_ROLES, null])
      for (const archived of [false, true])
        assert.equal(
          can(role, 'rejectProposal', { archived }),
          PROPOSAL_KINDS.some((kind) => canRejectProposal(role, kind, { archived })),
          `${role} ${archived}`,
        );
  });
});

describe('retenir et écarter, l’un ou l’autre (AO26, AO28 ; point 1 du ticket 17, à confirmer)', () => {
  test('une proposition en attente se retient ou s’écarte', () => {
    assert.equal(retainRefusal(null), null);
    assert.equal(rejectRefusal(null), null);
  });
  test('retenue : ne se retient pas deux fois, ne s’écarte pas', () => {
    assert.equal(retainRefusal('retained'), 'proposalAlreadyRetained');
    assert.equal(rejectRefusal('retained'), 'proposalAlreadyRetained');
  });
  test('écartée : ne se retient qu’après être revenu sur ce choix ; l’écarter de nouveau ne change rien', () => {
    assert.equal(retainRefusal('rejected'), 'proposalRejected');
    assert.equal(rejectRefusal('rejected'), null);
  });
});

describe('qui retient (AO29, AO57)', () => {
  test('propriétaire ou contributeur, les six sortes, sur une initiative non archivée', () => {
    for (const kind of PROPOSAL_KINDS) {
      assert.equal(canRetainProposal('owner', kind, { archived: false }), true, kind);
      assert.equal(canRetainProposal('contributor', kind, { archived: false }), true, kind);
      assert.equal(canRetainProposal('contributor', kind, { archived: true }), false, kind);
      assert.equal(canRetainProposal('owner', kind, { archived: true }), false, kind);
    }
  });
  test('ni un lecteur, ni un non-membre', () => {
    for (const kind of PROPOSAL_KINDS) {
      assert.equal(canRetainProposal('reader', kind, { archived: false }), false, kind);
      assert.equal(canRetainProposal(null, kind, { archived: false }), false, kind);
    }
  });
});

describe('formulaire prérempli (AO25, AO26)', () => {
  const requirement: AssistantProposal = {
    kind: 'requirement',
    title: 'Registre',
    ...common,
    type: 'business',
    needIds: ['n1'],
    needProposals: [1],
    parentId: 'r1',
    parentProposal: 3,
    stakeholderIds: ['s1', 's-supprimée'],
    stakeholderProposals: [0],
  };
  const existing = { stakeholderIds: ['s1', 's2'], needIds: ['n1', 'n2'], requirementIds: ['r1', 'r2'] };
  const kept = (index: number, id: string | null): RetainedProposalDto => ({ index, element: id ? { id, label: id } : null });

  test('proposition citée non retenue : champ vide, et la carte le dit', () => {
    assert.deepEqual(proposalPrefill({ ...requirement, parentId: null }, [], existing), {
      ...requirement,
      parentId: null,
      stakeholderIds: ['s1'],
    });
    assert.equal(pendingCitation(requirement, []), true);
  });

  test('une fois retenue, le lien est prérempli avec l’élément créé', () => {
    const retained = [kept(0, 's2'), kept(1, 'n2'), kept(3, 'r2')];
    const prefill = proposalPrefill({ ...requirement, parentId: null }, retained, existing);
    assert.deepEqual(prefill.kind === 'requirement' && [prefill.stakeholderIds, prefill.needIds, prefill.parentId], [
      ['s1', 's2'],
      ['n1', 'n2'],
      'r2',
    ]);
    assert.equal(pendingCitation(requirement, retained), false);
  });

  test('l’élément existant cité garde la priorité sur la parente proposée', () => {
    const prefill = proposalPrefill(requirement, [kept(3, 'r2')], existing);
    assert.equal(prefill.kind === 'requirement' && prefill.parentId, 'r1');
  });

  test('élément retenu puis supprimé, ou élément cité disparu : champ vide (AO24, AO26)', () => {
    const prefill = proposalPrefill(requirement, [kept(0, null), kept(1, 'n-supprimé')], { ...existing, requirementIds: [] });
    assert.deepEqual(prefill.kind === 'requirement' && [prefill.stakeholderIds, prefill.needIds, prefill.parentId], [['s1'], ['n1'], null]);
    assert.equal(pendingCitation(requirement, [kept(0, null), kept(1, null), kept(3, null)]), false);
  });

  test('sans citation, rien ne change', () => {
    const risk: AssistantProposal = { kind: 'risk', title: 'R', ...common, probability: 'low', impact: null };
    assert.deepEqual(proposalPrefill(risk, [], existing), risk);
    assert.equal(pendingCitation(risk, []), false);
  });
});
