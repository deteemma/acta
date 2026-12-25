import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASSISTANT_INSTALLATION_SETTINGS,
  checkRevertToFile,
  checkSettingValue,
  effectiveSettingValue,
  fileSettingValue,
  installationSettingRefusalParams,
  isProviderConfigured,
  isSecretSetting,
  needsReplaceConfirmation,
  NIGHTLY_RUN_SETTINGS,
  settingProvider,
} from './installation-settings.js';

test('sans valeur d’un administrateur, la valeur du fichier s’applique (RI4)', () => {
  assert.equal(effectiveSettingValue('http://assistant:8642', null), 'http://assistant:8642');
  assert.equal(effectiveSettingValue('', null), '');
});

test('la valeur d’un administrateur l’emporte sur le fichier, même vide (RI4)', () => {
  assert.equal(effectiveSettingValue('http://assistant:8642', 'https://hermes.exemple.org'), 'https://hermes.exemple.org');
  assert.equal(effectiveSettingValue('', 'http://autre:8642'), 'http://autre:8642');
});

test('adresse de l’assistant : http:// ou https:// seulement, sans essai de connexion (RI13)', () => {
  assert.deepEqual(checkSettingValue('assistantUrl', 'http://assistant:8642'), { value: 'http://assistant:8642' });
  assert.deepEqual(checkSettingValue('assistantUrl', ' https://hermes.exemple.org/ '), { value: 'https://hermes.exemple.org' });
  assert.deepEqual(checkSettingValue('assistantUrl', 'assistant:8642'), { refusal: 'invalidUrl' });
  assert.deepEqual(checkSettingValue('assistantUrl', 'ftp://assistant'), { refusal: 'invalidUrl' });
  assert.deepEqual(checkSettingValue('assistantUrl', 'http://'), { refusal: 'invalidUrl' });
});

test('la valeur du fichier s’applique sans « / » final ni espaces, comme une saisie (RI4)', () => {
  assert.equal(fileSettingValue('assistantUrl', ' http://assistant:8642/ '), 'http://assistant:8642');
  assert.equal(fileSettingValue('assistantUrl', undefined), '');
});

test('un champ vide est refusé (RI13)', () => {
  assert.deepEqual(checkSettingValue('assistantUrl', '   '), { refusal: 'empty' });
});

test('revenir à la valeur du fichier est refusé si le fichier ne donne pas d’adresse (décision du 02.12.2026)', () => {
  assert.equal(checkRevertToFile('assistantUrl', false, false), 'assistantUrlMissingFromFile');
  assert.equal(checkRevertToFile('assistantUrl', true, false), null);
});

// Identifiants Google et Microsoft (ticket 03).

test('identifiant et secret d’un fournisseur : champ non vide, sans essai de connexion (RI13)', () => {
  assert.deepEqual(checkSettingValue('googleClientId', ' 123.apps.googleusercontent.com '), { value: '123.apps.googleusercontent.com' });
  assert.deepEqual(checkSettingValue('microsoftClientSecret', ' s3cr3t '), { value: 's3cr3t' });
  assert.deepEqual(checkSettingValue('googleClientSecret', '  '), { refusal: 'empty' });
  assert.equal(fileSettingValue('microsoftClientId', ' abc '), 'abc');
  assert.equal(fileSettingValue('googleClientSecret', undefined), '');
});

test('seuls les secrets des fournisseurs sont masqués (RI12)', () => {
  assert.equal(isSecretSetting('googleClientSecret'), true);
  assert.equal(isSecretSetting('microsoftClientSecret'), true);
  assert.equal(isSecretSetting('googleClientId'), false);
  assert.equal(isSecretSetting('assistantUrl'), false);
});

test('un fournisseur est configuré dès que son identifiant client effectif est renseigné, secret ou non (RI15)', () => {
  assert.equal(isProviderConfigured({ googleClientId: 'abc', googleClientSecret: '' }, 'google'), true);
  assert.equal(isProviderConfigured({ googleClientId: '', googleClientSecret: 'secret' }, 'google'), false);
  assert.equal(isProviderConfigured({ googleClientId: 'abc' }, 'microsoft'), false);
});

test('chaque identifiant et chaque secret appartient à son fournisseur', () => {
  assert.equal(settingProvider('googleClientId'), 'google');
  assert.equal(settingProvider('microsoftClientSecret'), 'microsoft');
  assert.equal(settingProvider('assistantUrl'), null);
});

test('retour à un fichier sans valeur refusé tant que le fournisseur est activé (RI17)', () => {
  assert.equal(checkRevertToFile('googleClientId', false, true), 'providerEnabledValueMissingFromFile');
  assert.equal(checkRevertToFile('microsoftClientSecret', false, true), 'providerEnabledValueMissingFromFile');
  assert.equal(checkRevertToFile('googleClientId', false, false), null, 'fournisseur désactivé : il redevient non configuré');
  assert.equal(checkRevertToFile('googleClientId', true, true), null);
});

test('remplacer un identifiant ou un secret d’un fournisseur activé demande confirmation, sans blocage (RI18)', () => {
  assert.equal(needsReplaceConfirmation('googleClientSecret', true), true);
  assert.equal(needsReplaceConfirmation('microsoftClientId', true), true);
  assert.equal(needsReplaceConfirmation('googleClientId', false), false);
  assert.equal(needsReplaceConfirmation('assistantUrl', true), false);
});

// Modèle de l'assistant (ticket 04).

test('modèle de l’assistant : saisie libre, champ non vide, sans essai auprès d’Ollama (RI14)', () => {
  assert.deepEqual(checkSettingValue('assistantModel', ' batiai/gemma4-26b:iq4 '), { value: 'batiai/gemma4-26b:iq4' });
  assert.deepEqual(checkSettingValue('assistantModel', 'modele-inexistant-essai:test'), { value: 'modele-inexistant-essai:test' });
  assert.deepEqual(checkSettingValue('assistantModel', '  '), { refusal: 'empty' });
  assert.equal(fileSettingValue('assistantModel', ' gemma4:26b '), 'gemma4:26b');
});

test('le modèle de l’assistant est un réglage de l’onglet « Assistant », ni secret ni lié à un fournisseur (RI9)', () => {
  assert.deepEqual([...ASSISTANT_INSTALLATION_SETTINGS], ['assistantUrl', 'assistantModel']);
  assert.equal(isSecretSetting('assistantModel'), false);
  assert.equal(settingProvider('assistantModel'), null);
  assert.equal(needsReplaceConfirmation('assistantModel', true), false);
  assert.equal(checkRevertToFile('assistantModel', true, false), null);
});

// Réglages du passage de nuit (AO53, ADR-0034).

test('réglages du passage de nuit : les bornes sont incluses, la valeur s’enregistre sans espaces ni zéro inutile', () => {
  for (const [setting, value, saved] of [
    ['orientationNightlyTime', '00:00', '00:00'],
    ['orientationNightlyTime', ' 23:59 ', '23:59'],
    ['orientationAttempts', '0', '0'],
    ['orientationAttempts', '03', '3'],
    ['orientationRetryDelayMinutes', '5', '5'],
    ['orientationRetryDelayMinutes', '180', '180'],
  ] as const) {
    assert.deepEqual(checkSettingValue(setting, value), { value: saved });
  }
});

test('réglages du passage de nuit : hors bornes, le refus donne les bornes ; vide, il est refusé comme vide', () => {
  for (const value of ['24:00', '12:60', '2:00', '2 h']) {
    assert.deepEqual(checkSettingValue('orientationNightlyTime', value), { refusal: 'nightlyTimeOutOfBounds' }, value);
  }
  for (const value of ['4', '-1', '1.5']) {
    assert.deepEqual(checkSettingValue('orientationAttempts', value), { refusal: 'orientationAttemptsOutOfBounds' }, value);
  }
  for (const value of ['4', '181', '30 min']) {
    assert.deepEqual(checkSettingValue('orientationRetryDelayMinutes', value), { refusal: 'orientationRetryDelayOutOfBounds' }, value);
  }
  assert.deepEqual(checkSettingValue('orientationAttempts', ' '), { refusal: 'empty' });
  const bounds = (refusal: Parameters<typeof installationSettingRefusalParams>[0]) => {
    const { min, max } = installationSettingRefusalParams(refusal);
    return [min, max];
  };
  assert.deepEqual(bounds('nightlyTimeOutOfBounds'), ['00:00', '23:59']);
  assert.deepEqual(bounds('orientationAttemptsOutOfBounds'), [0, 3]);
  assert.deepEqual(bounds('orientationRetryDelayOutOfBounds'), [5, 180]);
  assert.deepEqual(installationSettingRefusalParams('empty'), {});
});

test('variable de nuit absente, vide ou hors bornes dans le fichier : sa valeur de départ, vers laquelle on peut revenir (AO53)', () => {
  const start = { orientationNightlyTime: '02:00', orientationAttempts: '1', orientationRetryDelayMinutes: '30' };
  for (const setting of NIGHTLY_RUN_SETTINGS) {
    for (const raw of [undefined, '', '999']) assert.equal(fileSettingValue(setting, raw), start[setting]);
    assert.equal(checkRevertToFile(setting, true, false), null);
  }
  assert.equal(fileSettingValue('orientationNightlyTime', ' 03:30 '), '03:30');
});

test('revenir à la valeur du fichier est refusé si le fichier ne donne pas de modèle (décision du 04.12.2026)', () => {
  assert.equal(checkRevertToFile('assistantModel', false, false), 'assistantModelMissingFromFile');
});
