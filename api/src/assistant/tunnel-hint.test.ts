import assert from 'node:assert/strict';
import { test } from 'node:test';
import { tunnelHint } from './tunnel-hint.js';

test('adresse du poste lui-même : le journal donne la commande qui ouvre le tunnel', () => {
  for (const url of ['http://host.docker.internal:8642', 'http://host.docker.internal:11434/'])
    assert.match(tunnelHint(url), /tunnel .*fermé.*bash scripts\/ouvrir-acces-assistant\.sh/);
});

test('en production, le journal ne parle pas de tunnel', () => {
  for (const url of ['http://assistant:8642', 'http://ollama:11434', 'adresse illisible']) assert.equal(tunnelHint(url), '');
});
