import { test } from 'node:test';
import assert from 'node:assert/strict';
import { arrivalOf, isIdentityProvider } from './access-requests.js';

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
