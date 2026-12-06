import { test } from 'node:test';
import assert from 'node:assert/strict';
import { syncedToday, syncIndicator } from './sync-indicator.js';

test('hors ligne : pastille « Hors ligne », même sans rien en attente (HL22)', () => {
  assert.deepEqual(syncIndicator({ online: false, pending: 0, unreadRefusals: 0 }), { state: 'offline', count: 0 });
});

test('compteur : créations en attente plus refus non lus (HL22)', () => {
  assert.deepEqual(syncIndicator({ online: false, pending: 2, unreadRefusals: 1 }), { state: 'offline', count: 3 });
  assert.deepEqual(syncIndicator({ online: true, pending: 2, unreadRefusals: 0 }), { state: 'online', count: 2 });
  assert.deepEqual(syncIndicator({ online: true, pending: 0, unreadRefusals: 1 }), { state: 'online', count: 1 });
});

test('nouvelle version : nuage et compteur à 1 si elle est seule à signaler (HL22)', () => {
  assert.deepEqual(syncIndicator({ online: true, pending: 0, unreadRefusals: 0, newVersion: true }), {
    state: 'online',
    count: 1,
  });
});

test('nouvelle version avec des créations en attente : elle compte 1 de plus (choix du 05.12.2026)', () => {
  assert.deepEqual(syncIndicator({ online: true, pending: 2, unreadRefusals: 0, newVersion: true }), {
    state: 'online',
    count: 3,
  });
});

test('en ligne, sans rien à signaler : pastille « En ligne » sans compteur (HL22, choix du 06.12.2026)', () => {
  assert.deepEqual(syncIndicator({ online: true, pending: 0, unreadRefusals: 0, newVersion: false }), {
    state: 'online',
    count: 0,
  });
});

test('réseau pas encore connu : traité comme en ligne, pas de pastille « Hors ligne » trompeuse', () => {
  assert.deepEqual(syncIndicator({ online: null, pending: 0, unreadRefusals: 0 }), { state: 'online', count: 0 });
  assert.deepEqual(syncIndicator({ online: null, pending: 1, unreadRefusals: 0 }), { state: 'online', count: 1 });
});

test('dernière synchronisation le jour même, à l’heure du téléphone', () => {
  const now = new Date(2026, 11, 5, 14, 46);
  assert.equal(syncedToday(new Date(2026, 11, 5, 0, 1).toISOString(), now), true);
  assert.equal(syncedToday(new Date(2026, 11, 4, 23, 59).toISOString(), now), false);
  assert.equal(syncedToday(new Date(2025, 11, 5, 9, 12).toISOString(), now), false);
});
