import { Injectable } from '@nestjs/common';
import {
  type ConclusionExclusions,
  type Locale,
  type ProposalChoice,
  type ProposalReading,
  questioningDataText,
  type ThemeNumber,
} from '@app/shared';
import { BabokService } from '../babok/babok.service.js';
import { DatabaseService, type Tx } from '../db/database.service.js';
import { SuggestedActionsService } from '../suggested-actions/suggested-actions.service.js';
import { AssistantContextService, type AuthorAccess, authorAccess } from './assistant-context.service.js';
import { authorRejectedProposals, initiativeRejectedProposals } from './rejected-proposals.service.js';
import { proposalReading, readThemes } from './theme-reading.js';

/** Ce que lit une étape de séance, tour ou conclusion. */
export interface QuestioningData {
  /** Données de la séance (AO37), telles que le modèle les reçoit. */
  text: string;
  /** Notes de toutes les séances précédentes de l'auteur sur l'initiative (AO47). */
  notes: string[];
  /** Ce que la conclusion ne repropose pas (AO38). */
  excluded: ConclusionExclusions;
  /** Ce que les propositions de la conclusion peuvent citer (AO23, AO24). */
  reading: ProposalReading;
}

/** Les données lues, ou les droits perdus de l'auteur. */
export type QuestioningRead = ({ outcome: 'read' } & QuestioningData) | { outcome: Exclude<AuthorAccess, 'ok'> };

/**
 * Données d'une séance (AO37, AO38), relues à chaque étape avec les droits de son
 * auteur (ADR-0006), dans une seule transaction : la RLS ne lui montre que ses
 * notes et ses propositions écartées. Tout est lu à chaque tour, l'assistant
 * pouvant y décider de conclure (AO36). Le texte est assemblé par @app/shared.
 */
@Injectable()
export class QuestioningReadingService {
  constructor(
    private readonly database: DatabaseService,
    private readonly context: AssistantContextService,
    private readonly babok: BabokService,
    private readonly suggestedActions: SuggestedActionsService,
  ) {}

  read(authorId: string, initiativeId: string, theme: ThemeNumber, locale: Locale): Promise<QuestioningRead> {
    return this.database.asUser(authorId, async (tx) => {
      const access = await authorAccess(tx, initiativeId, 'conductQuestioningSession');
      if (access !== 'ok') return { outcome: access };
      const context = await this.context.readInitiative(tx, initiativeId, locale);
      const { contents, ...citable } = await readThemes(tx, initiativeId);
      return {
        outcome: 'read',
        text: questioningDataText(locale, context, contents, theme),
        notes: await sessionNotes(tx, authorId, initiativeId),
        excluded: {
          advice: await adviceProposals(tx, initiativeId),
          rejectedInInitiative: await initiativeRejectedProposals(tx, initiativeId),
          rejectedByAuthor: await authorRejectedProposals(tx, authorId, initiativeId),
        },
        reading: await proposalReading(tx, initiativeId, citable, this.babok, this.suggestedActions),
      };
    });
  }
}

/** Notes gardées de l'auteur sur cette initiative, sur tout thème, de la plus ancienne à la plus récente (AO47). */
async function sessionNotes(tx: Tx, authorId: string, initiativeId: string): Promise<string[]> {
  const rows = await tx
    .selectFrom('session_note')
    .select('text')
    .where('author_id', '=', authorId)
    .where('initiative_id', '=', initiativeId)
    .orderBy('created_at')
    .orderBy('session_id')
    .execute();
  return rows.map((row) => row.text);
}

/** Propositions de l'avis d'orientation en cours, avec le choix fait sur chacune (AO38) ; aucune sans avis. */
async function adviceProposals(tx: Tx, initiativeId: string): Promise<ConclusionExclusions['advice']> {
  const advice = await tx.selectFrom('orientation_advice').select(['id', 'proposals']).where('initiative_id', '=', initiativeId).executeTakeFirst();
  if (!advice) return [];
  const chosen = async (table: 'orientation_retained_proposal' | 'orientation_rejected_proposal') => {
    const rows = await tx.selectFrom(table).select('proposal_index').where('advice_id', '=', advice.id).execute();
    return new Set(rows.map((row) => row.proposal_index));
  };
  const retained = await chosen('orientation_retained_proposal');
  const rejected = await chosen('orientation_rejected_proposal');
  const choiceOf = (index: number): ProposalChoice => (retained.has(index) ? 'retained' : rejected.has(index) ? 'rejected' : null);
  return advice.proposals.map(({ kind, title }, index) => ({ kind, title, choice: choiceOf(index) }));
}
