import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  addMemberSchema,
  canEditInitiativeCode,
  canToggleAgileExtension,
  createAccountSchema,
  createInitiativeSchema,
  updateInitiativeSchema,
  updateMemberSchema,
  updateMeSchema,
} from './schemas.js';

const valid = (input: unknown) => updateInitiativeSchema.safeParse(input).success;

test('on peut ne modifier que le nom', () => {
  assert.deepEqual(updateInitiativeSchema.parse({ name: ' CRM ' }), { name: 'CRM' });
});

test('la fiche complète est acceptée', () => {
  assert.equal(
    valid({
      code: 'CRM2',
      name: 'Refonte du CRM',
      description: 'Ligne 1\nLigne 2',
      analysisApproach: 'adaptive',
      startDate: '2026-11-01',
      plannedEndDate: '2027-03-31',
    }),
    true,
  );
});

test('l’approche d’analyse vaut prédictive, adaptative ou rien', () => {
  assert.equal(valid({ analysisApproach: 'predictive' }), true);
  assert.equal(valid({ analysisApproach: null }), true);
  assert.equal(valid({ analysisApproach: 'agile' }), false);
});

test('la description est facultative et limitée à 4 000 caractères', () => {
  assert.equal(updateInitiativeSchema.parse({ description: '   ' }).description, null);
  assert.equal(valid({ description: 'x'.repeat(4000) }), true);
  assert.equal(valid({ description: 'x'.repeat(4001) }), false);
});

test('les dates sont facultatives et au format AAAA-MM-JJ', () => {
  assert.equal(valid({ startDate: null, plannedEndDate: null }), true);
  assert.equal(valid({ startDate: '01.11.2026' }), false);
  assert.equal(valid({ startDate: '2026-02-30' }), false);
});

test('la fin prévue ne précède pas le début', () => {
  assert.equal(valid({ startDate: '2026-11-01', plannedEndDate: '2026-11-01' }), true);
  assert.equal(valid({ startDate: '2026-11-02', plannedEndDate: '2026-11-01' }), false);
});

test('le code suit la règle du code d’initiative', () => {
  assert.equal(valid({ code: '1AB' }), false);
});

test('l’invitation porte un courriel, un rôle et, au choix, l’indication « BA de l’équipe »', () => {
  assert.deepEqual(addMemberSchema.parse({ email: 'eve@exemple.test', role: 'reader' }), {
    email: 'eve@exemple.test',
    role: 'reader',
    isTeamBa: false,
  });
  assert.equal(addMemberSchema.parse({ email: 'eve@exemple.test', role: 'owner', isTeamBa: true }).isTeamBa, true);
});

test('une modification de membre porte soit le rôle, soit l’indication « BA de l’équipe »', () => {
  assert.equal(updateMemberSchema.safeParse({ role: 'owner' }).success, true);
  assert.equal(updateMemberSchema.safeParse({ isTeamBa: false }).success, true);
  assert.equal(updateMemberSchema.safeParse({ role: 'owner', isTeamBa: true }).success, false);
  assert.equal(updateMemberSchema.safeParse({}).success, false);
  assert.equal(updateMemberSchema.safeParse({ role: 'admin' }).success, false);
});

test('le compte modifie sa langue, ses bulles d’aide ou le repli de « Ce qui est attendu de vous », l’un sans les autres', () => {
  assert.equal(updateMeSchema.safeParse({ locale: 'en' }).success, true);
  assert.deepEqual(updateMeSchema.parse({ helpTipsEnabled: false }), { helpTipsEnabled: false });
  assert.deepEqual(updateMeSchema.parse({ expectedOfYouCollapsed: true }), { expectedOfYouCollapsed: true });
  assert.equal(updateMeSchema.safeParse({}).success, false);
  assert.equal(updateMeSchema.safeParse({ helpTipsEnabled: 'non' }).success, false);
  assert.equal(updateMeSchema.safeParse({ expectedOfYouCollapsed: null }).success, false);
  assert.equal(updateMeSchema.safeParse({ locale: null }).success, false);
});

test('le mot de passe temporaire d’un nouveau compte fait au moins 8 caractères', () => {
  const account = { username: 'dora', email: 'dora@exemple.test', firstName: 'Dora', lastName: 'Nouvelle' };
  assert.equal(createAccountSchema.safeParse({ ...account, temporaryPassword: '1234567' }).success, false);
  assert.equal(createAccountSchema.safeParse({ ...account, temporaryPassword: '12345678' }).success, true);
});

test('le code d’une initiative ne se modifie que par le propriétaire, tant qu’il n’est pas figé et que l’initiative est active', () => {
  const base = { myRole: 'owner', codeFrozen: false, archivedAt: null } as const;
  assert.equal(canEditInitiativeCode(base), true);
  assert.equal(canEditInitiativeCode({ ...base, myRole: 'contributor' }), false);
  assert.equal(canEditInitiativeCode({ ...base, codeFrozen: true }), false);
  assert.equal(canEditInitiativeCode({ ...base, archivedAt: '2026-11-01T00:00:00Z' }), false);
});

test('Extension Agile : activée ou désactivée par la fiche, jamais à la création (D10)', () => {
  assert.equal(updateInitiativeSchema.parse({ agileExtensionEnabled: true }).agileExtensionEnabled, true);
  assert.equal(valid({ agileExtensionEnabled: null }), false);
  assert.equal('agileExtensionEnabled' in createInitiativeSchema.parse({ code: 'AG', name: 'Agile', agileExtensionEnabled: true }), false);
});

test('l’identifiant d’une nouvelle initiative est toujours donné par l’API, jamais par l’appelant', () => {
  const id = '6f1c2a4e-8b3d-4c5e-9f70-1a2b3c4d5e6f';
  assert.equal('id' in createInitiativeSchema.parse({ id, code: 'AG', name: 'Agile' }), false);
});

test('Extension Agile : le propriétaire seul l’active ou la désactive, jamais sur une initiative archivée (D11)', () => {
  const base = { myRole: 'owner', archivedAt: null } as const;
  assert.equal(canToggleAgileExtension(base), true);
  assert.equal(canToggleAgileExtension({ ...base, myRole: 'contributor' }), false);
  assert.equal(canToggleAgileExtension({ ...base, myRole: 'reader' }), false);
  assert.equal(canToggleAgileExtension({ ...base, archivedAt: '2026-11-01T00:00:00Z' }), false);
});
