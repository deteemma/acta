import { test } from 'node:test';
import assert from 'node:assert/strict';
import { englishTermTooltip, pickLocale, pluralForm, translate } from './i18n.js';

test('le pluriel s’accorde selon la langue : 0 et 1 au singulier en français, 1 seul en anglais', () => {
  assert.deepEqual([0, 1, 2].map((n) => pluralForm('fr', n)), ['one', 'one', 'other']);
  assert.deepEqual([0, 1, 2].map((n) => pluralForm('en', n)), ['other', 'one', 'other']);
});

test('la langue proposée est la première langue préférée disponible', () => {
  assert.equal(pickLocale(['de-CH', 'en-GB', 'fr-FR']), 'en');
  assert.equal(pickLocale(['fr-CH']), 'fr');
});

test('à défaut de français ou d’anglais, le français est proposé', () => {
  assert.equal(pickLocale(['de-DE', 'it']), 'fr');
  assert.equal(pickLocale([]), 'fr');
});

test('les paramètres sont insérés dans le libellé traduit', () => {
  assert.equal(translate('fr', 'error.http', { status: 409 }), 'Erreur 409');
  assert.equal(translate('en', 'error.http', { status: 409 }), 'Error 409');
});

test('en français, le terme anglais du BABOK est proposé en info-bulle', () => {
  assert.equal(englishTermTooltip('fr', 'approach.predictive'), 'Predictive');
  assert.equal(englishTermTooltip('fr', 'approach.adaptive'), 'Adaptive');
  assert.equal(englishTermTooltip('en', 'approach.adaptive'), undefined);
});

test('en français, le nom anglais d’un rôle de partie prenante du BABOK est proposé en info-bulle', () => {
  assert.equal(translate('fr', 'stakeholderRole.domain_sme'), 'Expert métier du domaine');
  assert.equal(englishTermTooltip('fr', 'stakeholderRole.domain_sme'), 'Domain Subject Matter Expert');
});

test('en français, le terme anglais « Needs » du BACCM est proposé en info-bulle', () => {
  assert.equal(englishTermTooltip('fr', 'needs.section'), 'Needs');
});
