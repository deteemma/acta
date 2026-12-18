// Ticket 12 : deux variantes du schéma JSON demandé à Ollama (paramètre « format »),
// pour l'avis d'orientation (AO15, AO17) et la conclusion de séance (AO44, AO46).
// Champs des propositions : ticket 01, point 4. Listes de valeurs : celles d'ACTA
// (shared/src/stakeholders.ts, needs.ts, requirements.ts, tickets.ts, babok).
export const KINDS = ['stakeholder', 'need', 'requirement', 'question', 'risk', 'action'];
export const ROLES = ['business_analyst', 'customer', 'domain_sme', 'end_user', 'implementation_sme', 'operational_support',
  'project_manager', 'regulator', 'sponsor', 'supplier', 'tester'];
export const LEVELS = ['low', 'medium', 'high'];
export const NATURES = ['problem', 'opportunity'];
export const REQ_TYPES = ['business', 'stakeholder', 'solution', 'transition'];
export const TASKS = ['3.1', '3.2', '3.3', '3.4', '3.5', '4.1', '4.2', '4.3', '4.4', '4.5', '5.1', '5.2', '5.3', '5.4', '5.5',
  '6.1', '6.2', '6.3', '6.4', '7.1', '7.2', '7.3', '7.4', '7.5', '7.6', '8.1', '8.2', '8.3', '8.4', '8.5'];
export const TECHNIQUES = Array.from({ length: 50 }, (_, i) => `10.${i + 1}`);

const str = { type: 'string' };
const refs = { type: 'array', items: str };
const enumOf = (values) => ({ type: 'string', enum: values });
const common = { title: str, text: str, justification: str };

// Champs propres à chaque sorte.
const fieldsByKind = {
  stakeholder: { name: str, roles: { type: 'array', items: enumOf(ROLES) }, influence: enumOf(LEVELS), interest: enumOf(LEVELS) },
  need: { nature: enumOf(NATURES), origin_stakeholders: refs },
  requirement: { requirement_type: enumOf(REQ_TYPES), needs: refs, parent_requirement: str, sources: refs },
  question: { questioned_stakeholders: refs },
  risk: { probability: enumOf(LEVELS), impact: enumOf(LEVELS) },
  action: { babok_task: enumOf(TASKS), technique: enumOf(TECHNIQUES) },
};
// Champs que la sorte doit porter dans la variante « par sorte » (les autres restent facultatifs).
const requiredByKind = {
  stakeholder: ['name', 'roles', 'influence', 'interest'],
  need: ['nature', 'origin_stakeholders'],
  requirement: ['requirement_type', 'needs', 'sources'],
  question: ['questioned_stakeholders'],
  risk: ['probability', 'impact'],
  action: ['babok_task'],
};

// Variante A, « plat » : une seule forme de proposition, tous les champs de sorte facultatifs.
const proposalFlat = {
  type: 'object',
  properties: { kind: enumOf(KINDS), ...common, ...Object.assign({}, ...Object.values(fieldsByKind)) },
  required: ['kind', 'title', 'text', 'justification'],
};
// Variante B, « par sorte » : une forme par sorte (anyOf), avec ses champs obligatoires.
const proposalByKind = {
  anyOf: KINDS.map((kind) => ({
    type: 'object',
    properties: { kind: { type: 'string', enum: [kind] }, ...common, ...fieldsByKind[kind] },
    required: ['kind', 'title', 'text', 'justification', ...requiredByKind[kind]],
  })),
};

const avis = (proposal) => ({
  type: 'object',
  properties: {
    situation: str,
    theme: { type: 'object', properties: { number: { type: 'integer', enum: [1, 2, 3, 4, 5, 6, 7, 8] }, reason: str }, required: ['number', 'reason'] },
    to_do: {
      type: 'array',
      items: { type: 'object', properties: { babok_task: enumOf(TASKS), text: str, suggested_action: str }, required: ['babok_task', 'text'] },
    },
    proposals: { type: 'array', items: proposal },
  },
  required: ['situation', 'theme', 'to_do', 'proposals'],
});
const conclusion = (proposal) => ({
  type: 'object',
  properties: { synthesis: str, proposals: { type: 'array', items: proposal }, session_note: str },
  required: ['synthesis', 'proposals', 'session_note'],
});

// Variante C, « par thème » (essai complémentaire) : « par sorte », et les tâches de « à faire »
// limitées à celles du thème désigné (anyOf sur le couple thème, à faire). Les 40 premiers essais
// ont rangé les tâches 6.1 à 6.4 sous le thème 6 dans 7 avis sur 10 de l'initiative avancée.
export const TASKS_BY_THEME = {
  1: ['3.1', '3.3', '3.4'], 2: ['3.2', '4.5'], 3: ['4.1', '4.2', '4.3', '4.4'], 4: ['6.1', '6.2', '6.3', '6.4'],
  5: ['5.1', '5.2', '7.1', '7.4'], 6: ['5.3', '5.4', '5.5', '7.2', '7.3'], 7: ['7.5', '7.6'], 8: ['3.5', '8.1', '8.2', '8.3', '8.4', '8.5'],
};
const avisParTheme = (proposal) => ({
  anyOf: Object.entries(TASKS_BY_THEME).map(([n, taches]) => ({
    type: 'object',
    properties: {
      situation: str,
      theme: { type: 'object', properties: { number: { type: 'integer', enum: [Number(n)] }, reason: str }, required: ['number', 'reason'] },
      to_do: {
        type: 'array',
        items: { type: 'object', properties: { babok_task: enumOf(taches), text: str, suggested_action: str }, required: ['babok_task', 'text'] },
      },
      proposals: { type: 'array', items: proposal },
    },
    required: ['situation', 'theme', 'to_do', 'proposals'],
  })),
});

export const SCHEMAS = {
  plat: { avis: avis(proposalFlat), conclusion: conclusion(proposalFlat) },
  sorte: { avis: avis(proposalByKind), conclusion: conclusion(proposalByKind) },
  theme: { avis: avisParTheme(proposalByKind) },
};
export { fieldsByKind, requiredByKind };
