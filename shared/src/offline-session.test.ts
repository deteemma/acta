import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  keptSessionAfterSignIn,
  keptSessionState,
  memberFromClaims,
  readKeptSession,
  signInOutcome,
} from './offline-session.js';

const kept = {
  owner: 'alice',
  refreshToken: 'jeton-hors-ligne',
  tokenEndpoint: 'https://auth.exemple.test/token',
  admission: null,
  member: null,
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
  assert.deepEqual(keptSessionAfterSignIn(previous, 'alice', 'nouveau', 'https://t', null), {
    owner: 'alice',
    refreshToken: 'nouveau',
    tokenEndpoint: 'https://t',
    admission: admitted,
    member: null,
  });
  assert.equal(keptSessionAfterSignIn(previous, 'bob', 'nouveau', 'https://t', null).admission, null);
  assert.equal(keptSessionAfterSignIn(null, 'bob', 'nouveau', 'https://t', null).admission, null);
});

test('nom de l’utilisateur gardé avec la connexion, comme l’API le lit dans le jeton : responsable des créations en attente (HL17)', () => {
  const member = memberFromClaims({ sub: 'alice', email: 'alice@exemple.test', name: 'Alice Martin', preferred_username: 'alice' });
  assert.deepEqual(member, { userId: 'alice', email: 'alice@exemple.test', displayName: 'Alice Martin' });
  assert.deepEqual(memberFromClaims({ sub: 'bob', preferred_username: 'bob.durand' }), {
    userId: 'bob',
    email: null,
    displayName: 'bob.durand',
  });
  assert.equal(memberFromClaims({ name: 'Sans sub' }), null);
  assert.deepEqual(keptSessionAfterSignIn(null, 'alice', 'nouveau', 'https://t', member).member, member);
});

test('connexion gardée avant que le nom ne le soit : relue sans nom', () => {
  const beforeThisTicket = { owner: 'alice', refreshToken: 'jeton', tokenEndpoint: 'https://t', admission: null };
  assert.equal(readKeptSession(JSON.stringify(beforeThisTicket))?.member, null);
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
