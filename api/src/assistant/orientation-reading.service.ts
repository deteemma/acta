import { Injectable, Logger } from '@nestjs/common';
import {
  assistantChanges,
  assistantContextText,
  type Locale,
  orientationThemesText,
  type ProposalReading,
  type ReadElement,
  readElements,
  themeContents,
} from '@app/shared';
import { sql } from 'kysely';
import { BabokService } from '../babok/babok.service.js';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { SuggestedActionsService } from '../suggested-actions/suggested-actions.service.js';
import { AssistantContextService } from './assistant-context.service.js';

/** Ce que l'avis d'orientation lit d'une initiative. */
export interface OrientationReading {
  /** Langue de rédaction (AO14). */
  locale: Locale;
  /** Données lues (AO12), telles que le modèle les reçoit. */
  text: string;
  /** Ce que les propositions peuvent citer (AO24). */
  reading: ProposalReading;
  /** Empreintes des éléments lus (AO8). */
  elements: ReadElement[];
}

/**
 * Lecture des initiatives pour l'avis d'orientation (AO7, AO8, AO11 à AO14) : sans
 * auteur, comme un lecteur de l'initiative (DatabaseService.asOrientationReader).
 * Rien de ce qui appartient à une personne n'est lisible dans cette transaction.
 */
@Injectable()
export class OrientationReadingService {
  private readonly logger = new Logger(OrientationReadingService.name);

  constructor(
    private readonly database: DatabaseService,
    private readonly context: AssistantContextService,
    private readonly babok: BabokService,
    private readonly suggestedActions: SuggestedActionsService,
  ) {}

  /** Initiatives non archivées sans avis, ou changées depuis leur dernier avis réussi (AO7, AO8). */
  async changedInitiatives(): Promise<string[]> {
    const initiatives = await this.database.asAssistantWorker(async (tx) => {
      const { rows } = await sql<{ id: string }>`SELECT id FROM orientation_initiatives() AS id`.execute(tx);
      const advice = await tx.selectFrom('orientation_advice').select(['initiative_id', 'locale', 'read_elements']).execute();
      return rows.map(({ id }) => ({ id, advice: advice.find((a) => a.initiative_id === id) }));
    });
    const changed: string[] = [];
    for (const { id, advice } of initiatives) {
      try {
        if (!advice || (await this.hasChanged(id, advice))) changed.push(id);
      } catch (error) {
        // Une initiative en défaut n'arrête pas le passage des autres.
        this.logger.error(`passage de nuit, initiative ${id} : ${error instanceof Error ? error.message : 'lecture impossible'}`);
      }
    }
    return changed;
  }

  private hasChanged(initiativeId: string, advice: { locale: Locale; read_elements: ReadElement[] }): Promise<boolean> {
    return this.database.asOrientationReader(initiativeId, (tx) => this.changedIn(tx, initiativeId, advice));
  }

  /** L'initiative a changé depuis l'avis (AO8, AO19), d'après ce que voit la transaction en cours. */
  async changedIn(tx: Tx, initiativeId: string, advice: { locale: Locale; read_elements: ReadElement[] }): Promise<boolean> {
    const current = await this.context.currentInitiativeElements(tx, initiativeId, advice.locale);
    return assistantChanges(advice.read_elements, current).length > 0;
  }

  /** Null pour une initiative archivée ou supprimée (AO7). */
  read(initiativeId: string): Promise<OrientationReading | null> {
    return this.database.asOrientationReader(initiativeId, async (tx) => {
      const initiative = await tx.selectFrom('initiative').select('archived_at').where('id', '=', initiativeId).executeTakeFirst();
      if (!initiative || initiative.archived_at) return null;
      const locale = await ownerLocale(tx, initiativeId);
      const context = await this.context.readInitiative(tx, initiativeId, locale);
      const babok = await this.babok.load(tx);
      const { contents, stakeholders, needs, requirements } = await readThemes(tx, initiativeId);
      return {
        locale,
        text: `${assistantContextText(locale, context)}\n\n${orientationThemesText(locale, contents)}`,
        reading: {
          taskIds: babok.tasks.map((t) => t.id),
          techniqueIds: babok.techniques.map((t) => t.id),
          suggestedActions: await this.suggestedActions.listIn(tx, initiativeId),
          stakeholders,
          needs,
          requirements,
        },
        elements: readElements(context),
      };
    });
  }
}

/** Langue d'ACTA du premier propriétaire actif, le plus ancien par date d'entrée ; français à défaut (AO14). */
async function ownerLocale(tx: Tx, initiativeId: string): Promise<Locale> {
  const owner = await tx
    .selectFrom('initiative_member as m')
    .innerJoin('app_user as u', 'u.id', 'm.user_id')
    .select('u.locale')
    .where('m.initiative_id', '=', initiativeId)
    .where('m.role', '=', 'owner')
    .where('u.deactivated_at', 'is', null)
    .orderBy('m.created_at')
    .orderBy('m.user_id')
    .limit(1)
    .executeTakeFirst();
  return owner?.locale ?? 'fr';
}

/** Éléments de l'initiative rangés dans les huit thèmes (TH1, TH11), et ceux qu'une proposition peut citer. */
async function readThemes(tx: Tx, initiativeId: string) {
  const stakeholders = await tx.selectFrom('stakeholder').select(['id', 'name']).where('initiative_id', '=', initiativeId).execute();
  const needs = await tx.selectFrom('need').select(['id', 'reference']).where('initiative_id', '=', initiativeId).execute();
  const requirements = await tx.selectFrom('requirement').select(['id', 'reference']).where('initiative_id', '=', initiativeId).execute();
  const scenarios = await tx.selectFrom('gherkin_scenario').select('id').where('initiative_id', '=', initiativeId).execute();
  const tickets = await tx.selectFrom('ticket').select(['id', 'type', 'task_id']).where('initiative_id', '=', initiativeId).execute();
  const pages = await tx.selectFrom('page').select(['id', 'task_id', 'template_id']).where('initiative_id', '=', initiativeId).execute();
  const contents = themeContents({
    stakeholders,
    needs,
    requirements,
    scenarios,
    tickets,
    actions: tickets.flatMap((t) => (t.type === 'action' && t.task_id ? [{ id: t.id, taskId: t.task_id }] : [])),
    pages: pages.map((p) => ({ id: p.id, taskId: p.task_id, templateId: p.template_id })),
  });
  return { contents, stakeholders, needs, requirements };
}
