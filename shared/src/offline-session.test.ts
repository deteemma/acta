import { test } from 'node:test';
import assert from 'node:assert/strict';
import { keptSessionAfterSignIn, keptSessionState, readKeptSession, signInOutcome } from './offline-session.js';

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

test('utilisateur précédent inconnu (téléphone vide, ou connexion gardée illisible) : effacement par précaution (HL12)', () => {
  assert.equal(signInOutcome(null, 'alice', 0), 'erase');
  assert.equal(signInOutcome(null, 'alice', 1), 'confirmErase');
});

test('reconnexion du même utilisateur : sa dernière admission reste gardée jusqu’à la relecture', () => {
  const admitted = { status: 'admitted' } as const;
  const previous = { ...kept, refreshToken: null, admission: admitted };
  assert.deepEqual(keptSessionAfterSignIn(previous, 'alice', 'nouveau', 'https://t'), {
    owner: 'alice',
    refreshToken: 'nouveau',
    tokenEndpoint: 'https://t',
    admission: admitted,
  });
  assert.equal(keptSessionAfterSignIn(previous, 'bob', 'nouveau', 'https://t').admission, null);
  assert.equal(keptSessionAfterSignIn(null, 'bob', 'nouveau', 'https://t').admission, null);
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
