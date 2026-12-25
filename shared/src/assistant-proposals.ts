// Propositions de l'assistant (spécification « L'assistant qui oriente le BA »,
// AO21 à AO24 ; ticket 01, point 4) : des éléments à créer, jamais créés par
// l'assistant. Même forme pour l'avis d'orientation et la conclusion d'une séance.
import { NEED_NATURES, type NeedNature } from './needs.js';
import { REQUIREMENT_TYPES, type RequirementType } from './requirements.js';
import { can, type InitiativeAction, type InitiativeRole } from './roles.js';
import type { ProposalRefusal } from './proposal-origin.js';
import type { MemberNameDto } from './schemas.js';
import { STAKEHOLDER_LEVELS, STAKEHOLDER_ROLES, type StakeholderLevel, type StakeholderRole } from './stakeholders.js';
import type { SuggestedAction } from './suggested-actions.js';
import { RISK_LEVELS, type RiskLevel } from './tickets.js';

/** Les six sortes (AO21). */
export const PROPOSAL_KINDS = ['stakeholder', 'need', 'requirement', 'question', 'risk', 'action'] as const;
export type ProposalKind = (typeof PROPOSAL_KINDS)[number];

/** Droit de créer l'élément à la main, celui de la route de création (AO29) : Question et Risque sont des tickets. */
export const PROPOSAL_CREATE_PERMISSION = {
  stakeholder: 'editStakeholders',
  need: 'editNeeds',
  requirement: 'editRequirements',
  question: 'editActions',
  risk: 'editActions',
  action: 'editActions',
} as const satisfies Record<ProposalKind, InitiativeAction>;

/**
 * Sorte de proposition que crée la route générique des tickets pour ce type : la
 * Question et le Risque ; l'Action garde sa route (AO21). Null pour tout autre type.
 */
export const ticketProposalKind = (type: string): Extract<ProposalKind, 'question' | 'risk'> | null =>
  type === 'question' || type === 'risk' ? type : null;

/**
 * Retenir une proposition d'un avis : le droit de créer l'élément à la main, sur
 * une initiative non archivée ; jamais un lecteur (AO29, AO57).
 */
export const canRetainProposal = (role: InitiativeRole | null | undefined, kind: ProposalKind, initiative: { archived: boolean }): boolean =>
  can(role, PROPOSAL_CREATE_PERMISSION[kind], initiative);

/**
 * Écarter une proposition d'un avis, ou revenir sur ce choix : le même droit que
 * pour la retenir (AO29, AO57). La route, commune aux six sortes, exige
 * `rejectProposal` ; l'API vérifie ensuite la sorte de la proposition.
 */
export const canRejectProposal = canRetainProposal;

/** Choix déjà fait sur une proposition d'un avis ou d'une conclusion : retenue, écartée, ou aucun (en attente). */
export type ProposalChoice = 'retained' | 'rejected' | null;
export const proposalChoice = (made: { retained: boolean; rejected: boolean }): ProposalChoice =>
  made.retained ? 'retained' : made.rejected ? 'rejected' : null;

/**
 * Retenir et écarter s'excluent (AO28, décision du 24.12.2026) : une
 * proposition retenue ne se retient pas une seconde fois (AO26) ; une proposition
 * écartée ne se retient qu'après être revenu sur ce choix.
 */
export const retainRefusal = (choice: ProposalChoice): ProposalRefusal | null =>
  choice === 'retained' ? 'proposalAlreadyRetained' : choice === 'rejected' ? 'proposalRejected' : null;

/** Une proposition retenue ne s'écarte pas ; l'écarter de nouveau ne change rien. */
export const rejectRefusal = (choice: ProposalChoice): ProposalRefusal | null => (choice === 'retained' ? 'proposalAlreadyRetained' : null);

interface ProposalBase {
  title: string;
  /** Description ou énoncé. */
  text: string;
  /** « Pourquoi : », affichée sur la carte, jamais recopiée dans l'élément. */
  justification: string;
}

/**
 * Une valeur inexploitable a laissé son champ vide (AO24) ; les éléments cités sont
 * des identifiants. Une proposition du même avis citée l'est par sa position dans
 * la liste (`…Proposals`, `parentProposal`, AO25) : champ absent si elle n'en cite
 * aucune, comme dans les avis produits avant le ticket 16.
 */
export type AssistantProposal = ProposalBase &
  (
    | { kind: 'stakeholder'; roles: StakeholderRole[]; influence: StakeholderLevel | null; interest: StakeholderLevel | null }
    | { kind: 'need'; nature: NeedNature | null; stakeholderIds: string[]; stakeholderProposals?: number[] }
    | {
        kind: 'requirement';
        type: RequirementType | null;
        needIds: string[];
        needProposals?: number[];
        parentId: string | null;
        parentProposal?: number;
        stakeholderIds: string[];
        stakeholderProposals?: number[];
      }
    | { kind: 'question'; stakeholderIds: string[]; stakeholderProposals?: number[] }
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
const sameLabel = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * Éléments cités : les identifiants de ceux qui existent, sans doublon (AO24), et
 * les libellés restés sans élément, qui citent peut-être une autre proposition (AO25).
 */
interface Citation {
  ids: string[];
  unmatched: string[];
}
const cited = <E extends { id: string }>(elements: readonly E[], labelOf: (element: E) => string, value: unknown): Citation => {
  const ids: string[] = [];
  const unmatched: string[] = [];
  for (const label of textsOf(value)) {
    const id = elements.find((e) => sameLabel(labelOf(e), label))?.id;
    if (id === undefined) unmatched.push(label);
    else if (!ids.includes(id)) ids.push(id);
  }
  return { ids, unmatched };
};

/** Proposition lue, avec les libellés de ses citations restés sans élément existant, par sorte citée. */
interface ParsedProposal {
  proposal: AssistantProposal;
  unmatched: Partial<Record<'stakeholders' | 'needs' | 'parent', string[]>>;
}

function parseProposal(raw: unknown, reading: ProposalReading): ParsedProposal | null {
  if (!isRecord(raw)) return null;
  const kind = oneOf(PROPOSAL_KINDS, raw.kind);
  // Une partie prenante a un nom, celui que porte son formulaire, plutôt qu'un titre.
  const title = (kind === 'stakeholder' && textOf(raw.name)) || textOf(raw.title);
  if (!kind || !title) return null;
  const base = { title, text: textOf(raw.text), justification: textOf(raw.justification) };
  const stakeholders = (value: unknown) => cited(reading.stakeholders, (s) => s.name, value);
  switch (kind) {
    case 'stakeholder':
      return {
        proposal: {
          kind,
          ...base,
          roles: STAKEHOLDER_ROLES.filter((role) => textsOf(raw.roles).includes(role)),
          influence: oneOf(STAKEHOLDER_LEVELS, raw.influence),
          interest: oneOf(STAKEHOLDER_LEVELS, raw.interest),
        },
        unmatched: {},
      };
    case 'need': {
      const origin = stakeholders(raw.origin_stakeholders);
      return {
        proposal: { kind, ...base, nature: oneOf(NEED_NATURES, raw.nature), stakeholderIds: origin.ids },
        unmatched: { stakeholders: origin.unmatched },
      };
    }
    case 'requirement': {
      const needs = cited(reading.needs, (n) => n.reference, raw.needs);
      const parent = cited(reading.requirements, (r) => r.reference, [raw.parent_requirement]);
      const sources = stakeholders(raw.sources);
      return {
        proposal: {
          kind,
          ...base,
          type: oneOf(REQUIREMENT_TYPES, raw.requirement_type),
          needIds: needs.ids,
          parentId: parent.ids[0] ?? null,
          stakeholderIds: sources.ids,
        },
        unmatched: { needs: needs.unmatched, parent: parent.ids.length > 0 ? [] : parent.unmatched, stakeholders: sources.unmatched },
      };
    }
    case 'question': {
      const questioned = stakeholders(raw.questioned_stakeholders);
      return { proposal: { kind, ...base, stakeholderIds: questioned.ids }, unmatched: { stakeholders: questioned.unmatched } };
    }
    case 'risk':
      return {
        proposal: { kind, ...base, probability: oneOf(RISK_LEVELS, raw.probability), impact: oneOf(RISK_LEVELS, raw.impact) },
        unmatched: {},
      };
    case 'action':
      return {
        proposal: { kind, ...base, taskId: oneOf(reading.taskIds, raw.babok_task), techniqueId: oneOf(reading.techniqueIds, raw.technique) },
        unmatched: {},
      };
  }
}

/** Action déjà proposée par une règle fixe affichée : même tâche et même technique, absente comprise (AO23). */
const repeatsSuggestedAction = (proposal: AssistantProposal, { suggestedActions }: ProposalReading): boolean =>
  proposal.kind === 'action' &&
  suggestedActions.some((s) => s.taskId === proposal.taskId && s.techniqueId === proposal.techniqueId);

/**
 * Positions des autres propositions montrées, de la sorte `kind`, dont le titre
 * est un des libellés, sans doublon (AO25) ; jamais la proposition elle-même.
 */
function citedProposals(shown: readonly AssistantProposal[], self: number, kind: ProposalKind, labels: readonly string[] = []): number[] {
  const indexes = labels.map((label) => shown.findIndex((p, i) => i !== self && p.kind === kind && sameLabel(p.title, label)));
  return [...new Set(indexes.filter((i) => i >= 0))];
}

/** Ajoute à une proposition les propositions du même avis qu'elle cite, s'il y en a (AO25). */
function linkProposals({ proposal, unmatched }: ParsedProposal, self: number, shown: readonly AssistantProposal[]): AssistantProposal {
  const stakeholderProposals = citedProposals(shown, self, 'stakeholder', unmatched.stakeholders);
  const withStakeholders = stakeholderProposals.length > 0 ? { stakeholderProposals } : {};
  switch (proposal.kind) {
    case 'need':
    case 'question':
      return { ...proposal, ...withStakeholders };
    case 'requirement': {
      const needProposals = citedProposals(shown, self, 'need', unmatched.needs);
      const [parentProposal] = citedProposals(shown, self, 'requirement', unmatched.parent);
      return {
        ...proposal,
        ...(needProposals.length > 0 && { needProposals }),
        ...(parentProposal !== undefined && { parentProposal }),
        ...withStakeholders,
      };
    }
    default:
      return proposal;
  }
}

/**
 * Proposition retenue (AO26) : l'élément créé, son identifiant et ce qui le
 * désigne (référence, ou nom d'une partie prenante) ; null s'il a été supprimé
 * depuis (« élément supprimé »).
 */
export interface RetainedProposalDto {
  /** Position de la proposition dans la liste de l'avis ou de la conclusion. */
  index: number;
  element: { id: string; label: string } | null;
}

/** Proposition écartée dans l'avis ou la conclusion (AO28) : qui l'a écartée, et quand. */
export interface RejectedProposalDto {
  /** Position de la proposition dans la liste de l'avis ou de la conclusion. */
  index: number;
  rejectedBy: MemberNameDto;
  /** ISO. */
  rejectedAt: string;
}

/** Propositions d'un avis ou d'une conclusion de séance, et les choix déjà faits sur elles (AO26, AO28). */
export interface ProposalListDto {
  proposals: AssistantProposal[];
  retained: RetainedProposalDto[];
  rejected: RejectedProposalDto[];
}

/** Proposition d'une liste d'écartées, celle de l'initiative (AO31) ou celle d'un BA (AO32) : sa sorte et son titre. */
export interface RejectedProposal {
  kind: ProposalKind;
  title: string;
}

/** Éléments de l'initiative que le formulaire peut proposer, au moment de l'ouvrir. */
export interface ExistingElements {
  stakeholderIds: readonly string[];
  needIds: readonly string[];
  requirementIds: readonly string[];
}

/** Élément créé par une proposition retenue, s'il existe encore. */
const retainedElement = (retained: readonly RetainedProposalDto[], index: number): string | undefined =>
  retained.find((r) => r.index === index)?.element?.id;

/** Éléments cités, puis ceux créés en retenant les propositions citées, encore présents dans l'initiative (AO24, AO25). */
const prefilledIds = (ids: readonly string[], proposals: readonly number[] = [], retained: readonly RetainedProposalDto[], existing: readonly string[]) =>
  [...new Set([...ids, ...proposals.flatMap((i) => retainedElement(retained, i) ?? [])])].filter((id) => existing.includes(id));

/**
 * Ce que « Retenir » met dans le formulaire de création (AO25, AO26) : une
 * proposition citée et déjà retenue y apparaît par l'élément créé ; un élément
 * qui n'est plus dans l'initiative laisse le champ vide.
 */
export function proposalPrefill(
  proposal: AssistantProposal,
  retained: readonly RetainedProposalDto[],
  existing: ExistingElements,
): AssistantProposal {
  const stakeholders = (p: { stakeholderIds: string[]; stakeholderProposals?: number[] }) =>
    prefilledIds(p.stakeholderIds, p.stakeholderProposals, retained, existing.stakeholderIds);
  switch (proposal.kind) {
    case 'need':
    case 'question':
      return { ...proposal, stakeholderIds: stakeholders(proposal) };
    case 'requirement': {
      const parent = proposal.parentId ?? (proposal.parentProposal === undefined ? undefined : retainedElement(retained, proposal.parentProposal));
      return {
        ...proposal,
        needIds: prefilledIds(proposal.needIds, proposal.needProposals, retained, existing.needIds),
        parentId: parent && existing.requirementIds.includes(parent) ? parent : null,
        stakeholderIds: stakeholders(proposal),
      };
    }
    default:
      return proposal;
  }
}

/** Propositions du même avis que cite celle-ci (AO25). */
function citedIndexes(proposal: AssistantProposal): number[] {
  switch (proposal.kind) {
    case 'need':
    case 'question':
      return proposal.stakeholderProposals ?? [];
    case 'requirement':
      return [
        ...(proposal.stakeholderProposals ?? []),
        ...(proposal.needProposals ?? []),
        ...(proposal.parentProposal === undefined ? [] : [proposal.parentProposal]),
      ];
    default:
      return [];
  }
}

/** Elle cite une proposition pas encore retenue : « retenez-la d'abord pour que le lien soit prérempli » (AO25). */
export const pendingCitation = (proposal: AssistantProposal, retained: readonly RetainedProposalDto[]): boolean =>
  citedIndexes(proposal).some((index) => !retained.some((r) => r.index === index));

/** Les propositions à montrer, dans l'ordre de l'assistant (AO23, AO24), liées entre elles (AO25). */
export function parseProposals(raw: readonly unknown[], reading: ProposalReading): AssistantProposal[] {
  const parsed = raw
    .map((item) => parseProposal(item, reading))
    .filter((item) => item !== null)
    .filter((item) => !repeatsSuggestedAction(item.proposal, reading));
  const shown = parsed.map((item) => item.proposal);
  return parsed.map((item, index) => linkProposals(item, index, shown));
}
