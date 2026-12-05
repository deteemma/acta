import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ActionDto } from './actions.js';
import type { BabokDto } from './babok.js';
import { buildOfflineCopy, initiativeFilterNeedsNetwork, readOfflineCopy } from './offline-copy.js';
import type { InitiativeDto } from './schemas.js';
import { deliveredTicketTypes } from './ticket-type-catalog.js';

const person = { userId: 'alice', email: 'alice@exemple.test', displayName: 'Alice' };
const babok = { knowledgeAreas: [] } as unknown as BabokDto;
const ticketTypes = deliveredTicketTypes();

function initiative(code: string, archivedAt: string | null = null): InitiativeDto {
  return {
    id: code.toLowerCase(),
    code,
    name: `Initiative ${code}`,
    description: null,
    analysisApproach: null,
    startDate: null,
    plannedEndDate: null,
    archivedAt,
    createdAt: '2026-10-01T08:00:00.000Z',
    myRole: 'contributor',
    codeFrozen: false,
    agileExtensionEnabled: false,
  };
}

function action(id: string, of: InitiativeDto, status: ActionDto['status'] = 'todo'): ActionDto {
  return {
    id,
    initiative: { id: of.id, code: of.code, name: of.name, archived: of.archivedAt != null, myRole: of.myRole, agileExtensionEnabled: false },
    reference: `${of.code}-AC-001`,
    title: id,
    description: null,
    taskId: '4.1',
    techniqueId: null,
    agileTechniqueId: null,
    assignee: { ...person, eligible: true },
    assignedBy: person,
    assignedAt: '2026-10-01T08:00:00.000Z',
    dueDate: null,
    epic: null,
    status,
    stakeholders: [],
    needs: [],
    requirements: [],
    createdAt: '2026-10-01T08:00:00.000Z',
    createdBy: person,
    updatedAt: '2026-10-01T08:00:00.000Z',
    updatedBy: person,
  };
}

const crm = initiative('CRM');
const old = initiative('OLD', '2026-11-01T08:00:00.000Z');

test('la copie garde mes actions des initiatives non archivées, tous statuts confondus (HL2)', () => {
  const copy = buildOfflineCopy({
    owner: 'sub-alice',
    syncedAt: '2026-12-05T10:00:00.000Z',
    actions: [action('a1', crm, 'todo'), action('a2', crm, 'done'), action('a3', crm, 'cancelled')],
    initiatives: [crm],
    babok,
    ticketTypes,
  });
  assert.deepEqual(
    copy.actions.map((a) => a.id),
    ['a1', 'a2', 'a3'],
  );
  assert.equal(copy.owner, 'sub-alice');
  assert.equal(copy.syncedAt, '2026-12-05T10:00:00.000Z');
  assert.equal(copy.babok, babok);
  assert.equal(copy.ticketTypes, ticketTypes);
});

test('une initiative archivée reste dans la copie, mais sans ses actions (HL3)', () => {
  const copy = buildOfflineCopy({
    owner: 'sub-alice',
    syncedAt: '2026-12-05T10:00:00.000Z',
    actions: [action('a1', crm), action('a2', old)],
    initiatives: [crm, old],
    babok,
    ticketTypes,
  });
  assert.deepEqual(
    copy.actions.map((a) => a.id),
    ['a1'],
  );
  assert.deepEqual(
    copy.initiatives.map((i) => i.code),
    ['CRM', 'OLD'],
  );
});

test('une copie enregistrée se relit pour son utilisateur seulement', () => {
  const copy = buildOfflineCopy({
    owner: 'sub-alice',
    syncedAt: '2026-12-05T10:00:00.000Z',
    actions: [action('a1', crm)],
    initiatives: [crm],
    babok,
    ticketTypes,
  });
  const stored = JSON.stringify(copy);
  assert.deepEqual(readOfflineCopy(stored, 'sub-alice'), copy);
  assert.equal(readOfflineCopy(stored, 'sub-bob'), null);
});

test('hors ligne, le filtre sur une initiative archivée est grisé, pas celui d’une initiative active (HL24)', () => {
  assert.equal(initiativeFilterNeedsNetwork(old), true);
  assert.equal(initiativeFilterNeedsNetwork(crm), false);
});

test('une copie illisible ou incomplète est ignorée', () => {
  assert.equal(readOfflineCopy('{pas du JSON', 'sub-alice'), null);
  assert.equal(readOfflineCopy('null', 'sub-alice'), null);
  assert.equal(readOfflineCopy(JSON.stringify({ owner: 'sub-alice' }), 'sub-alice'), null);
});
