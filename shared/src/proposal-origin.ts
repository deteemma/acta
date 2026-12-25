// Origine d'un élément créé en retenant une proposition de l'assistant
// (spécification « L'assistant qui oriente le BA », AO26, AO27). Module sans
// dépendance : les schémas de création des éléments l'importent.
import { z } from 'zod';

const index = z.number().int().min(0);
/**
 * Proposition d'où part une création (AO26) : l'avis, ou la séance de questionnement
 * dont c'est la conclusion (AO44), par son identifiant, et sa position dans la liste.
 */
export const proposalOriginSchema = z.union([z.object({ adviceId: z.string().uuid(), index }), z.object({ sessionId: z.string().uuid(), index })]);
export type ProposalOrigin = z.infer<typeof proposalOriginSchema>;

/**
 * Refus d'une création depuis une proposition, renvoyés par l'API (`refusal`) :
 * - `proposalNotOffered` : l'avis a été remplacé, ou la proposition n'est pas de la sorte créée ;
 * - `proposalSessionErased` : la séance dont c'était la conclusion a été effacée (AO45) ;
 * - `proposalAlreadyRetained` : elle a déjà été retenue, par un autre membre peut-être (AO26) ;
 *   elle ne s'écarte plus non plus ;
 * - `proposalRejected` : elle a été écartée ; on revient sur ce choix avant de la retenir (AO28).
 */
export const PROPOSAL_REFUSALS = ['proposalNotOffered', 'proposalSessionErased', 'proposalAlreadyRetained', 'proposalRejected'] as const;
export type ProposalRefusal = (typeof PROPOSAL_REFUSALS)[number];
export const isProposalRefusal = (value: unknown): value is ProposalRefusal => PROPOSAL_REFUSALS.some((r) => r === value);
