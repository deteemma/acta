import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseApkVersion } from './mobile-release.js';

test('numéro du dernier APK publié : X.Y.Z, sans le « v » (ADR-0031, décision 1)', () => {
  assert.equal(parseApkVersion('1.6.0\n'), '1.6.0');
  assert.equal(parseApkVersion('  12.0.3  '), '12.0.3');
});

test('fichier vide ou numéro illisible : aucun APK publié (HL33)', () => {
  assert.equal(parseApkVersion(''), null);
  assert.equal(parseApkVersion('v1.6.0'), null);
  assert.equal(parseApkVersion('local'), null);
  assert.equal(parseApkVersion('1.6'), null);
});
