import { test } from 'node:test';
import assert from 'node:assert/strict';
import { checkRevertToFile, checkSettingValue, effectiveSettingValue, fileSettingValue } from './installation-settings.js';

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
  assert.equal(checkRevertToFile('assistantUrl', false), 'assistantUrlMissingFromFile');
  assert.equal(checkRevertToFile('assistantUrl', true), null);
});
