import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptSessionState, readKeptSession, signInOutcome } from './offline-session.js';

const kept = {
  owner: 'alice',
  refreshToken: 'jeton-hors-ligne',
  tokenEndpoint: 'https://auth.exemple.test/token',
  admission: null,
};

test('jeton hors ligne gardé : ouverture directe, sans écran de connexion (HL8)', () => {
  assert.equal(keptSessionState(readKeptSession(JSON.stringify(kept))), 'signedIn');
});

test('renouvellement refusé : session expirée, le propriétaire du contenu reste connu (HL10)', () => {
  const expired = readKeptSession(JSON.stringify({ ...kept, refreshToken: null }));
  assert.equal(keptSessionState(expired), 'expired');
  assert.equal(expired?.owner, 'alice');
});

test('rien de gardé, ou illisible : déconnecté', () => {
  assert.equal(keptSessionState(readKeptSession(null)), 'signedOut');
  assert.equal(keptSessionState(readKeptSession('{')), 'signedOut');
  assert.equal(keptSessionState(readKeptSession(JSON.stringify({ refreshToken: 'x' }))), 'signedOut');
});

test('connexion sur un téléphone vide : rien à effacer', () => {
  assert.equal(signInOutcome(null, 'alice', 0), 'keep');
});

test('reconnexion du même utilisateur : la copie et les créations en attente restent (HL10)', () => {
  assert.equal(signInOutcome('alice', 'alice', 3), 'keep');
});

test('autre utilisateur sans création en attente : effacement sans avertissement (HL12)', () => {
  assert.equal(signInOutcome('alice', 'bob', 0), 'erase');
});

test('autre utilisateur avec des créations en attente : avertissement d’abord (HL26)', () => {
  assert.equal(signInOutcome('alice', 'bob', 2), 'confirmErase');
});
