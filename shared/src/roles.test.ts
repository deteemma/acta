import { test } from 'node:test';
import assert from 'node:assert/strict';
import { can, hasAtLeast, initiativeAccessRefusal } from './roles.js';

test('refus d’accès distingués (HL20) : introuvable pour un non-membre, archivée, rôle insuffisant', () => {
  assert.equal(initiativeAccessRefusal(null, 'editActions', { archived: true }), 'notFound');
  assert.equal(initiativeAccessRefusal('contributor', 'editActions', { archived: true }), 'initiativeArchived');
  assert.equal(initiativeAccessRefusal('reader', 'editActions', { archived: true }), 'initiativeArchived');
  assert.equal(initiativeAccessRefusal('reader', 'editActions', { archived: false }), 'forbidden');
  assert.equal(initiativeAccessRefusal('contributor', 'editActions', { archived: false }), null);
  assert.equal(initiativeAccessRefusal('reader', 'view', { archived: true }), null);
});

test('le lecteur peut consulter mais pas modifier', () => {
  assert.equal(can('reader', 'view'), true);
  assert.equal(can('reader', 'edit'), false);
});

test('le contributeur peut modifier mais pas gérer les membres', () => {
  assert.equal(can('contributor', 'edit'), true);
  assert.equal(can('contributor', 'manageMembers'), false);
});

test('le propriétaire a tous les droits', () => {
  assert.equal(can('owner', 'delete'), true);
  assert.equal(can('owner', 'manageMembers'), true);
});

test('un non-membre n’a aucun droit', () => {
  assert.equal(hasAtLeast(null, 'reader'), false);
});

test('seul le propriétaire modifie le code et archive l’initiative', () => {
  assert.equal(can('contributor', 'editCode'), false);
  assert.equal(can('contributor', 'archive'), false);
  assert.equal(can('owner', 'editCode'), true);
  assert.equal(can('owner', 'archive'), true);
});

test('une initiative archivée est en lecture seule pour tous ses membres', () => {
  const archived = { archived: true };
  assert.equal(can('reader', 'view', archived), true);
  assert.equal(can('contributor', 'edit', archived), false);
  assert.equal(can('owner', 'edit', archived), false);
  assert.equal(can('owner', 'editCode', archived), false);
  assert.equal(can('owner', 'manageMembers', archived), false);
});

test('le propriétaire peut encore désarchiver ou supprimer une initiative archivée', () => {
  const archived = { archived: true };
  assert.equal(can('owner', 'archive', archived), true);
  assert.equal(can('owner', 'delete', archived), true);
  assert.equal(can('contributor', 'archive', archived), false);
});

test('tout membre peut demander un changement de l’équipe, même sur une initiative archivée', () => {
  // Le détail (qui peut faire quoi, et seulement quitter une initiative
  // archivée) est vérifié par checkTeamChange (team.ts).
  assert.equal(can('reader', 'changeTeam'), true);
  assert.equal(can(null, 'changeTeam'), false);
  assert.equal(can('reader', 'changeTeam', { archived: true }), true);
});

test('actions : propriétaire et contributeurs les gèrent, le lecteur consulte ; archivée, plus personne', () => {
  assert.equal(can('owner', 'editActions'), true);
  assert.equal(can('contributor', 'editActions'), true);
  assert.equal(can('reader', 'editActions'), false);
  assert.equal(can('owner', 'editActions', { archived: true }), false);
});

test('parties prenantes : propriétaire et contributeurs les gèrent, le lecteur consulte ; archivée, plus personne', () => {
  assert.equal(can('owner', 'editStakeholders'), true);
  assert.equal(can('contributor', 'editStakeholders'), true);
  assert.equal(can('reader', 'editStakeholders'), false);
  assert.equal(can('contributor', 'editStakeholders', { archived: true }), false);
});

test('propriétaire et contributeurs écrivent les besoins ; lecteurs consultent ; archivée : lecture seule', () => {
  assert.equal(can('owner', 'editNeeds'), true);
  assert.equal(can('contributor', 'editNeeds'), true);
  assert.equal(can('reader', 'editNeeds'), false);
  assert.equal(can('contributor', 'editNeeds', { archived: true }), false);
});

test('propriétaire et contributeurs écrivent les exigences, statut compris ; lecteurs consultent ; archivée : lecture seule', () => {
  assert.equal(can('owner', 'editRequirements'), true);
  assert.equal(can('contributor', 'editRequirements'), true);
  assert.equal(can('reader', 'editRequirements'), false);
  assert.equal(can('contributor', 'editRequirements', { archived: true }), false);
});

test('propriétaire et contributeurs écartent une suggestion ; lecteurs non ; archivée : refusé', () => {
  assert.equal(can('owner', 'dismissSuggestedActions'), true);
  assert.equal(can('contributor', 'dismissSuggestedActions'), true);
  assert.equal(can('reader', 'dismissSuggestedActions'), false);
  assert.equal(can('contributor', 'dismissSuggestedActions', { archived: true }), false);
});

test('avis d’orientation : tout membre le lit, lecteur compris, initiative archivée comprise ; un non-membre, non (AO16, AO57)', () => {
  for (const role of ['owner', 'contributor', 'reader'] as const) {
    assert.equal(can(role, 'viewOrientationAdvice'), true, role);
    assert.equal(can(role, 'viewOrientationAdvice', { archived: true }), true, `${role}, archivée`);
  }
  assert.equal(can(null, 'viewOrientationAdvice'), false);
});

test('séance de questionnement : propriétaire et contributeur la conduisent, initiative non archivée ; son auteur la lit tant qu’il est membre (AO34, AO57)', () => {
  assert.equal(can('owner', 'conductQuestioningSession'), true);
  assert.equal(can('contributor', 'conductQuestioningSession'), true);
  assert.equal(can('reader', 'conductQuestioningSession'), false);
  assert.equal(can('owner', 'conductQuestioningSession', { archived: true }), false);
  assert.equal(can('reader', 'viewQuestioningSession', { archived: true }), true);
  assert.equal(can(null, 'viewQuestioningSession'), false);
  assert.equal(can('reader', 'eraseSessionNote', { archived: true }), true);
  assert.equal(can(null, 'eraseSessionNote'), false);
});

test('liens : propriétaire et contributeur les créent et les retirent ; lecteur et initiative archivée : lecture seule', () => {
  assert.equal(can('owner', 'editLinks'), true);
  assert.equal(can('contributor', 'editLinks'), true);
  assert.equal(can('reader', 'editLinks'), false);
  assert.equal(can('contributor', 'editLinks', { archived: true }), false);
});

test('pièces jointes : propriétaire et contributeur ajoutent, renomment et suppriment tout fichier ; lecteur et archivée : ouvrir et télécharger', () => {
  assert.equal(can('owner', 'editAttachments'), true);
  assert.equal(can('contributor', 'editAttachments'), true);
  assert.equal(can('reader', 'editAttachments'), false);
  assert.equal(can('owner', 'editAttachments', { archived: true }), false);
  assert.equal(can('reader', 'view', { archived: true }), true);
});

test('commentaires : propriétaire et contributeur commentent, seul un propriétaire supprime ceux des autres ; archivée : lecture seule', () => {
  assert.equal(can('owner', 'comment'), true);
  assert.equal(can('contributor', 'comment'), true);
  assert.equal(can('reader', 'comment'), false);
  assert.equal(can('owner', 'deleteAnyComment'), true);
  assert.equal(can('contributor', 'deleteAnyComment'), false);
  assert.equal(can('owner', 'comment', { archived: true }), false);
  assert.equal(can('owner', 'deleteAnyComment', { archived: true }), false);
});

test('pages : propriétaire et contributeur écrivent ; lecteur et initiative archivée : lecture seule', () => {
  assert.equal(can('owner', 'editPages'), true);
  assert.equal(can('contributor', 'editPages'), true);
  assert.equal(can('reader', 'editPages'), false);
  assert.equal(can('owner', 'editPages', { archived: true }), false);
  assert.equal(can('reader', 'view', { archived: true }), true);
});

test('assistant : tout membre demande et voit ses demandes, lecteur et initiative archivée compris ; un non-membre rien (AS1, AS40)', () => {
  for (const role of ['owner', 'contributor', 'reader'] as const) {
    assert.equal(can(role, 'askAssistant'), true);
    assert.equal(can(role, 'askAssistant', { archived: true }), true);
    assert.equal(can(role, 'viewAssistantRequests', { archived: true }), true);
  }
  assert.equal(can(null, 'askAssistant'), false);
  assert.equal(can(null, 'viewAssistantRequests'), false);
});

test('assistant : tout membre annule ses demandes, lecteur et initiative archivée compris ; un non-membre rien (AS6, AS40)', () => {
  for (const role of ['owner', 'contributor', 'reader'] as const) {
    assert.equal(can(role, 'cancelAssistantRequest', { archived: true }), true);
  }
  assert.equal(can(null, 'cancelAssistantRequest'), false);
});

test('assistant : tout membre efface ses demandes, lecteur et initiative archivée compris ; un non-membre rien (AS9, AS40)', () => {
  for (const role of ['owner', 'contributor', 'reader'] as const) {
    assert.equal(can(role, 'eraseAssistantRequest', { archived: true }), true);
  }
  assert.equal(can(null, 'eraseAssistantRequest'), false);
});

test('assistant : tout membre ouvre ses avis, lecteur et initiative archivée compris ; un non-membre rien (AS23, AS40)', () => {
  for (const role of ['owner', 'contributor', 'reader'] as const) {
    assert.equal(can(role, 'openAssistantAdvice', { archived: true }), true);
  }
  assert.equal(can(null, 'openAssistantAdvice'), false);
});

test('séance de questionnement : son auteur, même devenu lecteur ou sur une initiative archivée, la lit, l’abandonne et l’efface, sans la poursuivre (AO43, AO57)', () => {
  for (const action of ['viewQuestioningSession', 'abandonQuestioningSession', 'eraseQuestioningSession'] as const) {
    for (const role of ['owner', 'contributor', 'reader'] as const) {
      assert.equal(can(role, action), true);
      assert.equal(can(role, action, { archived: true }), true);
    }
    assert.equal(can(null, action), false);
  }
  assert.equal(can('contributor', 'conductQuestioningSession'), true);
  assert.equal(can('reader', 'conductQuestioningSession'), false);
  assert.equal(can('owner', 'conductQuestioningSession', { archived: true }), false);
});

test('propriétaires et contributeurs écrivent les scénarios, tout membre les lit ; archivée : lecture seule (phase 3, D17)', () => {
  assert.equal(can('owner', 'editScenarios'), true);
  assert.equal(can('contributor', 'editScenarios'), true);
  assert.equal(can('reader', 'editScenarios'), false);
  assert.equal(can(null, 'editScenarios'), false);
  assert.equal(can('owner', 'editScenarios', { archived: true }), false);
  assert.equal(can('reader', 'view', { archived: true }), true);
});
