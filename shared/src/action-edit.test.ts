import { test } from 'node:test';
import assert from 'node:assert/strict';
import { actionChanges, actionEditAccess, actionEditDraft } from './action-edit.js';

const initiative = (myRole: 'owner' | 'contributor' | 'reader', archived = false) => ({ initiative: { myRole, archived } });

test('HL39 : « Modifier » pour un propriétaire ou un contributeur, la note pour un lecteur', () => {
  assert.equal(actionEditAccess(initiative('owner')), 'edit');
  assert.equal(actionEditAccess(initiative('contributor')), 'edit');
  assert.equal(actionEditAccess(initiative('reader')), 'readerNote');
});

test('HL39 : initiative archivée, ni bouton ni note, quel que soit le rôle', () => {
  assert.equal(actionEditAccess(initiative('owner', true)), 'none');
  assert.equal(actionEditAccess(initiative('reader', true)), 'none');
});

const action = {
  title: 'Cartographier les parties prenantes',
  status: 'in_progress',
  dueDate: '2026-12-15',
  description: 'Lister les **sponsors**.',
};

test('HL38 : formulaire tel que l’action, rien ne diffère', () => {
  assert.deepEqual(actionChanges(action, actionEditDraft(action)), {});
});

test('HL40 : seuls les champs changés partent', () => {
  const draft = { ...actionEditDraft(action), status: 'done', dueDate: null };
  assert.deepEqual(actionChanges(action, draft), { status: 'done', dueDate: null });
});

test('HL37 : la description se modifie dans sa forme enregistrée ; vide, elle part effacée', () => {
  const withoutDescription = { ...action, description: null };
  assert.equal(actionEditDraft(withoutDescription).description, '');
  assert.deepEqual(actionChanges(withoutDescription, actionEditDraft(withoutDescription)), {});
  assert.deepEqual(actionChanges(action, { ...actionEditDraft(action), description: '' }), { description: '' });
});

test('HL37 : un titre changé part tel que saisi, une échéance ajoutée aussi', () => {
  const withoutDue = { ...action, dueDate: null };
  const draft = { ...actionEditDraft(withoutDue), title: 'Cartographier les parties prenantes du CRM', dueDate: '2027-01-08' };
  assert.deepEqual(actionChanges(withoutDue, draft), {
    title: 'Cartographier les parties prenantes du CRM',
    dueDate: '2027-01-08',
  });
});
