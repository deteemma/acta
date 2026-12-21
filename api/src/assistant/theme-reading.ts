import { themeContents } from '@app/shared';
import type { Tx } from '../db/database.service.js';

/**
 * Éléments de l'initiative rangés dans les huit thèmes (TH1, TH11), selon les droits
 * de `tx` : pour l'avis d'orientation (AO12), avec ceux qu'une proposition peut
 * citer, et pour une séance de questionnement (AO37), scénarios compris.
 */
export async function readThemes(tx: Tx, initiativeId: string) {
  const stakeholders = await tx.selectFrom('stakeholder').select(['id', 'name']).where('initiative_id', '=', initiativeId).execute();
  const needs = await tx
    .selectFrom('need')
    .select(['id', 'reference'])
    .where('initiative_id', '=', initiativeId)
    .orderBy('reference')
    .execute();
  const requirements = await tx
    .selectFrom('requirement')
    .select(['id', 'reference'])
    .where('initiative_id', '=', initiativeId)
    .orderBy('reference')
    .execute();
  const scenarios = await tx
    .selectFrom('gherkin_scenario as s')
    .innerJoin('requirement as r', 'r.id', 's.requirement_id')
    .select(['s.id', 's.reference', 's.title', 's.text', 'r.reference as requirement'])
    .where('s.initiative_id', '=', initiativeId)
    .orderBy('r.reference')
    .orderBy('s.position')
    .execute();
  const tickets = await tx
    .selectFrom('ticket')
    .select(['id', 'reference', 'type', 'task_id'])
    .where('initiative_id', '=', initiativeId)
    .orderBy('reference')
    .execute();
  const pages = await tx
    .selectFrom('page')
    .select(['id', 'reference', 'task_id', 'template_id'])
    .where('initiative_id', '=', initiativeId)
    .orderBy('reference')
    .execute();
  const contents = themeContents({
    stakeholders,
    needs,
    requirements,
    scenarios,
    tickets,
    actions: tickets.flatMap((t) => (t.type === 'action' && t.task_id ? [{ id: t.id, taskId: t.task_id }] : [])),
    pages: pages.map((p) => ({ id: p.id, reference: p.reference, taskId: p.task_id, templateId: p.template_id })),
  });
  return { contents, stakeholders, needs, requirements };
}
