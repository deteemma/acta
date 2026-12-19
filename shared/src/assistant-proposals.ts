// Propositions de l'assistant (spécification « L'assistant qui oriente le BA »,
// AO21 à AO24 ; ticket 01, point 4) : des éléments à créer, jamais créés par
// l'assistant. Même forme pour l'avis d'orientation et, plus tard, la conclusion
// d'une séance.
import { NEED_NATURES, type NeedNature } from './needs.js';
import { REQUIREMENT_TYPES, type RequirementType } from './requirements.js';
import { STAKEHOLDER_LEVELS, STAKEHOLDER_ROLES, type StakeholderLevel, type StakeholderRole } from './stakeholders.js';
import type { SuggestedAction } from './suggested-actions.js';
import { RISK_LEVELS, type RiskLevel } from './tickets.js';

/** Les six sortes (AO21). */
export const PROPOSAL_KINDS = ['stakeholder', 'need', 'requirement', 'question', 'risk', 'action'] as const;
export type ProposalKind = (typeof PROPOSAL_KINDS)[number];

interface ProposalBase {
  title: string;
  /** Description ou énoncé. */
  text: string;
  /** « Pourquoi : », affichée sur la carte, jamais recopiée dans l'élément. */
  justification: string;
}

/** Une valeur inexploitable a laissé son champ vide (AO24) ; les éléments cités sont des identifiants. */
export type AssistantProposal = ProposalBase &
  (
    | { kind: 'stakeholder'; roles: StakeholderRole[]; influence: StakeholderLevel | null; interest: StakeholderLevel | null }
    | { kind: 'need'; nature: NeedNature | null; stakeholderIds: string[] }
    | { kind: 'requirement'; type: RequirementType | null; needIds: string[]; parentId: string | null; stakeholderIds: string[] }
    | { kind: 'question'; stakeholderIds: string[] }
    | { kind: 'risk'; probability: RiskLevel | null; impact: RiskLevel | null }
    | { kind: 'action'; taskId: string | null; techniqueId: string | null }
  );

/** Ce que la lecture a vu de l'initiative et des listes d'ACTA : seules valeurs qu'une proposition peut citer (AO24). */
export interface ProposalReading {
  taskIds: readonly string[];
  techniqueIds: readonly string[];
  /** Actions suggérées affichées au moment de la lecture (AO23). */
  suggestedActions: readonly SuggestedAction[];
  stakeholders: readonly { id: string; name: string }[];
  needs: readonly { id: string; reference: string }[];
  requirements: readonly { id: string; reference: string }[];
}

/** Schéma JSON, tel que le paramètre `format` d'Ollama le reçoit. */
export type JsonSchema = { [key: string]: unknown };

export const stringSchema = { type: 'string' } as const;
export const enumSchema = (values: readonly string[]) => ({ type: 'string', enum: values });
const listSchema = (items: JsonSchema) => ({ type: 'array', items });
export const objectSchema = (properties: JsonSchema, required: readonly string[] = Object.keys(properties)) => ({
  type: 'object',
  properties,
  required,
});

/**
 * Une forme par sorte, avec ses champs (ticket 12, point 5) : une forme unique
 * laisse le modèle oublier les champs de la sorte. Parent et technique sont facultatifs.
 */
export function proposalSchema({ taskIds, techniqueIds }: Pick<ProposalReading, 'taskIds' | 'techniqueIds'>): JsonSchema {
  const names = listSchema(stringSchema);
  const level = enumSchema(STAKEHOLDER_LEVELS);
  const fields: Record<ProposalKind, { required: JsonSchema; optional?: JsonSchema }> = {
    stakeholder: { required: { name: stringSchema, roles: listSchema(enumSchema(STAKEHOLDER_ROLES)), influence: level, interest: level } },
    need: { required: { nature: enumSchema(NEED_NATURES), origin_stakeholders: names } },
    requirement: {
      required: { requirement_type: enumSchema(REQUIREMENT_TYPES), needs: names, sources: names },
      optional: { parent_requirement: stringSchema },
    },
    question: { required: { questioned_stakeholders: names } },
    risk: { required: { probability: enumSchema(RISK_LEVELS), impact: enumSchema(RISK_LEVELS) } },
    action: { required: { babok_task: enumSchema(taskIds) }, optional: { technique: enumSchema(techniqueIds) } },
  };
  return {
    anyOf: PROPOSAL_KINDS.map((kind) => {
      const required = {
        kind: enumSchema([kind]),
        title: stringSchema,
        text: stringSchema,
        justification: stringSchema,
        ...fields[kind].required,
      };
      return objectSchema({ ...required, ...fields[kind].optional }, Object.keys(required));
    }),
  };
}

type Raw = Record<string, unknown>;
export const isRecord = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
export const textOf = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');
const textsOf = (value: unknown): string[] => (Array.isArray(value) ? value.map(textOf).filter(Boolean) : []);
/** La valeur si elle est dans la liste d'ACTA, sinon null (AO24). */
export const oneOf = <T extends string>(values: readonly T[], value: unknown): T | null => values.find((v) => v === value) ?? null;
/** Identifiants des éléments cités qui existent, sans doublon (AO24). */
const cited = <E extends { id: string }>(elements: readonly E[], labelOf: (element: E) => string, value: unknown): string[] => {
  const ids = textsOf(value).map((label) => elements.find((e) => labelOf(e).toLowerCase() === label.toLowerCase())?.id);
  return [...new Set(ids.filter((id) => id !== undefined))];
};

function parseProposal(raw: unknown, reading: ProposalReading): AssistantProposal | null {
  if (!isRecord(raw)) return null;
  const kind = oneOf(PROPOSAL_KINDS, raw.kind);
  // Une partie prenante a un nom, celui que porte son formulaire, plutôt qu'un titre.
  const title = (kind === 'stakeholder' && textOf(raw.name)) || textOf(raw.title);
  if (!kind || !title) return null;
  const base = { title, text: textOf(raw.text), justification: textOf(raw.justification) };
  const stakeholderIds = (value: unknown) => cited(reading.stakeholders, (s) => s.name, value);
  switch (kind) {
    case 'stakeholder':
      return {
        kind,
        ...base,
        roles: STAKEHOLDER_ROLES.filter((role) => textsOf(raw.roles).includes(role)),
        influence: oneOf(STAKEHOLDER_LEVELS, raw.influence),
        interest: oneOf(STAKEHOLDER_LEVELS, raw.interest),
      };
    case 'need':
      return { kind, ...base, nature: oneOf(NEED_NATURES, raw.nature), stakeholderIds: stakeholderIds(raw.origin_stakeholders) };
    case 'requirement':
      return {
        kind,
        ...base,
        type: oneOf(REQUIREMENT_TYPES, raw.requirement_type),
        needIds: cited(reading.needs, (n) => n.reference, raw.needs),
        parentId: cited(reading.requirements, (r) => r.reference, [raw.parent_requirement])[0] ?? null,
        stakeholderIds: stakeholderIds(raw.sources),
      };
    case 'question':
      return { kind, ...base, stakeholderIds: stakeholderIds(raw.questioned_stakeholders) };
    case 'risk':
      return { kind, ...base, probability: oneOf(RISK_LEVELS, raw.probability), impact: oneOf(RISK_LEVELS, raw.impact) };
    case 'action':
      return { kind, ...base, taskId: oneOf(reading.taskIds, raw.babok_task), techniqueId: oneOf(reading.techniqueIds, raw.technique) };
  }
}

/** Action déjà proposée par une règle fixe affichée : même tâche et même technique, absente comprise (AO23). */
const repeatsSuggestedAction = (proposal: AssistantProposal, { suggestedActions }: ProposalReading): boolean =>
  proposal.kind === 'action' &&
  suggestedActions.some((s) => s.taskId === proposal.taskId && s.techniqueId === proposal.techniqueId);

/** Les propositions à montrer, dans l'ordre de l'assistant (AO23, AO24). */
export function parseProposals(raw: readonly unknown[], reading: ProposalReading): AssistantProposal[] {
  return raw
    .map((item) => parseProposal(item, reading))
    .filter((proposal) => proposal !== null)
    .filter((proposal) => !repeatsSuggestedAction(proposal, reading));
}
