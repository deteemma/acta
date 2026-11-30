import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  type AccessRequestDto,
  arrivalOf,
  checkAccessRequestDecision,
  decisionsFor,
  isIdentityProvider,
  sortAccessRequests,
} from './access-requests.js';
import type { AccountState } from './admin.js';

test('un compte inconnu arrivé par Google crée une Demande d’accès du fournisseur « google »', () => {
  assert.deepEqual(arrivalOf(['google']), { kind: 'accessRequest', provider: 'google' });
});

test('un compte inconnu arrivé par Microsoft crée une Demande d’accès du fournisseur « microsoft »', () => {
  assert.deepEqual(arrivalOf(['microsoft']), { kind: 'accessRequest', provider: 'microsoft' });
});

test('un compte inconnu sans fournisseur (créé par l’administrateur, compte de test) devient Utilisateur', () => {
  assert.deepEqual(arrivalOf([]), { kind: 'user' });
});

test('seuls Google et Microsoft sont des Fournisseurs de connexion', () => {
  assert.equal(isIdentityProvider('google'), true);
  assert.equal(isIdentityProvider('microsoft'), true);
  assert.equal(isIdentityProvider('github'), false);
});

test('en attente : accepter ou refuser ; refusée : accepter ou supprimer', () => {
  assert.deepEqual(decisionsFor('pending'), ['accept', 'refuse']);
  assert.deepEqual(decisionsFor('refused'), ['accept', 'delete']);
});

const accounts: AccountState[] = [
  { id: 'admin', enabled: true, isAdmin: true },
  { id: 'ancien', enabled: true, isAdmin: false },
  { id: 'inactif', enabled: false, isAdmin: true },
];

test('seul un administrateur actif décide (CE13)', () => {
  assert.equal(checkAccessRequestDecision(accounts, 'admin', 'pending', 'accept'), null);
  assert.equal(checkAccessRequestDecision(accounts, 'ancien', 'pending', 'accept'), 'forbidden');
  assert.equal(checkAccessRequestDecision(accounts, 'inactif', 'pending', 'refuse'), 'forbidden');
  assert.equal(checkAccessRequestDecision(accounts, 'inconnu', 'refused', 'delete'), 'forbidden');
});

test('une demande refusée ne se refuse plus ; une demande en attente ne se supprime pas (CE15, CE16)', () => {
  assert.equal(checkAccessRequestDecision(accounts, 'admin', 'refused', 'refuse'), 'requestNotPending');
  assert.equal(checkAccessRequestDecision(accounts, 'admin', 'pending', 'delete'), 'requestNotRefused');
  assert.equal(checkAccessRequestDecision(accounts, 'admin', 'refused', 'accept'), null);
  assert.equal(checkAccessRequestDecision(accounts, 'admin', 'refused', 'delete'), null);
});

const request = (accountId: string, status: 'pending' | 'refused', createdAt: string, decidedAt: string | null = null): AccessRequestDto => ({
  accountId,
  email: `${accountId}@google.test`,
  displayName: null,
  provider: 'google',
  status,
  createdAt,
  decidedByName: decidedAt ? 'Admin' : null,
  decidedAt,
});

test('en attente, les plus anciennes d’abord ; refusées à part, les plus récemment refusées d’abord (CE10)', () => {
  const list = sortAccessRequests([
    request('b', 'pending', '2026-11-30T10:00:00Z'),
    request('r1', 'refused', '2026-11-01T00:00:00Z', '2026-11-02T00:00:00Z'),
    request('a', 'pending', '2026-11-29T10:00:00Z'),
    request('r2', 'refused', '2026-11-03T00:00:00Z', '2026-11-04T00:00:00Z'),
  ]);
  assert.deepEqual(list.pending.map((r) => r.accountId), ['a', 'b']);
  assert.deepEqual(list.refused.map((r) => r.accountId), ['r2', 'r1']);
});
