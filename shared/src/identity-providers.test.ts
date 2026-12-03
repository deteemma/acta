import { test } from 'node:test';
import assert from 'node:assert/strict';
import { becomesConfigured, checkProviderChange, deactivationImpact, isProviderEnabled } from './identity-providers.js';

test('un fournisseur non configuré qui reçoit son identifiant client reste désactivé (RI15, RI16)', () => {
  assert.equal(becomesConfigured(false, true), true);
  assert.equal(becomesConfigured(true, true), false);
  assert.equal(becomesConfigured(false, false), false);
  assert.equal(becomesConfigured(true, false), false);
});

test('sans choix d’un administrateur, un fournisseur est activé si ses identifiants sont présents (CE24)', () => {
  assert.equal(isProviderEnabled(true, null), true);
  assert.equal(isProviderEnabled(false, null), false);
});

test('le choix de l’administrateur l’emporte, mais un fournisseur non configuré reste désactivé (CE22, CE24)', () => {
  assert.equal(isProviderEnabled(true, false), false);
  assert.equal(isProviderEnabled(true, true), true);
  assert.equal(isProviderEnabled(false, true), false);
});

const account = (id: string, over: Partial<{ enabled: boolean; isAdmin: boolean; hasPassword: boolean; provider: string | null }> = {}) => ({
  id,
  enabled: true,
  isAdmin: false,
  hasPassword: false,
  provider: null,
  ...over,
});
const passwordAdmin = account('a-mdp', { isAdmin: true, hasPassword: true });
const googleAdmin = account('a-google', { isAdmin: true, provider: 'google' });
const microsoftAdmin = account('a-microsoft', { isAdmin: true, provider: 'microsoft' });
const BOTH = ['google', 'microsoft'] as const;

test('désactiver Google est permis tant qu’un administrateur actif garde un mot de passe (CE26)', () => {
  assert.equal(checkProviderChange([googleAdmin, passwordAdmin], 'a-google', 'google', true, false, BOTH), null);
});

test('désactiver Google est permis si un administrateur né de Microsoft garde son fournisseur activé (CE26)', () => {
  assert.equal(checkProviderChange([googleAdmin, microsoftAdmin], 'a-google', 'google', true, false, BOTH), null);
});

test('désactiver Google est refusé s’il ne laisse aucun administrateur actif capable de se connecter (CE26)', () => {
  assert.equal(checkProviderChange([googleAdmin], 'a-google', 'google', true, false, BOTH), 'noAdminCanSignIn');
});

test('un administrateur né de Microsoft ne compte pas si Microsoft est déjà désactivé (CE26)', () => {
  assert.equal(checkProviderChange([googleAdmin, microsoftAdmin], 'a-google', 'google', true, false, ['google']), 'noAdminCanSignIn');
});

test('un administrateur au compte désactivé ne compte pas, même avec un mot de passe (CE26)', () => {
  const disabledAdmin = account('a-off', { isAdmin: true, hasPassword: true, enabled: false });
  assert.equal(checkProviderChange([googleAdmin, disabledAdmin], 'a-google', 'google', true, false, BOTH), 'noAdminCanSignIn');
});

test('les deux fournisseurs peuvent être désactivés ensemble ; l’activation n’est jamais refusée pour cela (CE23)', () => {
  assert.equal(checkProviderChange([passwordAdmin], 'a-mdp', 'microsoft', true, false, ['microsoft']), null);
  assert.equal(checkProviderChange([googleAdmin], 'a-google', 'microsoft', true, true, []), null);
});

test('un fournisseur non configuré ne se change pas (CE22)', () => {
  assert.equal(checkProviderChange([passwordAdmin], 'a-mdp', 'google', false, true, []), 'providerNotConfigured');
});

test('l’auteur doit être encore administrateur actif', () => {
  assert.equal(checkProviderChange([passwordAdmin, account('u')], 'u', 'google', true, true, BOTH), 'forbidden');
  const former = account('a-off', { isAdmin: true, hasPassword: true, enabled: false });
  assert.equal(checkProviderChange([passwordAdmin, former], 'a-off', 'google', true, true, BOTH), 'forbidden');
});

test('la confirmation compte les Utilisateurs nés du fournisseur, au compte actif, sans mot de passe (CE25)', () => {
  const accounts = [
    account('g1', { provider: 'google' }),
    account('g2', { provider: 'google', hasPassword: true }),
    account('g3', { provider: 'google', enabled: false }),
    account('m1', { provider: 'microsoft' }),
    account('p1', { hasPassword: true }),
    googleAdmin,
  ];
  assert.deepEqual(deactivationImpact(accounts, 'a-mdp', 'google', BOTH), { users: 2, includesYou: false });
  assert.deepEqual(deactivationImpact(accounts, 'a-google', 'google', BOTH), { users: 2, includesYou: true });
});

test('un fournisseur déjà désactivé ne fait plus perdre la connexion à personne', () => {
  assert.deepEqual(deactivationImpact([account('g1', { provider: 'google' })], 'x', 'google', ['microsoft']), {
    users: 0,
    includesYou: false,
  });
});
