import { type ProposalReading, themeContents } from '@app/shared';
import type { BabokService } from '../babok/babok.service.js';
import type { Tx } from '../db/database.service.js';
import type { SuggestedActionsService } from '../suggested-actions/suggested-actions.service.js';

/**
 * Ce que peuvent citer les propositions d'un avis d'orientation ou de la
 * conclusion d'une séance (AO23, AO24) : les éléments lus par `readThemes`, le
 * référentiel et les actions suggérées affichées au moment de la lecture.
 */
export async function proposalReading(
  tx: Tx,
  initiativeId: string,
  { stakeholders, needs, requirements }: Pick<ProposalReading, 'stakeholders' | 'needs' | 'requirements'>,
  babokService: Pick<BabokService, 'load'>,
  suggestedActions: Pick<SuggestedActionsService, 'listIn'>,
): Promise<ProposalReading> {
  const babok = await babokService.load(tx);
  return {
    taskIds: babok.tasks.map((t) => t.id),
    techniqueIds: babok.techniques.map((t) => t.id),
    suggestedActions: await suggestedActions.listIn(tx, initiativeId),
    stakeholders,
    needs,
    requirements,
  };
}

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
