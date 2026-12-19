import type { DisplayKey } from '@/lib/display'
import { MAX_SETS, PATH_LIMIT, type PathKind } from '@/model/analysis/types'
import type {
  Form,
  NodeType,
  Role,
  Sign,
  Strength,
  Subtype,
} from '@/model/schema'
import type { AnalysisKey } from '@/store/uiStore'

export const ROLE_LABELS: Record<Role, string> = {
  exposure: 'Exposure',
  outcome: 'Outcome',
  latent: 'Latent',
  adjusted: 'Adjusted',
  selected: 'Selected',
  other: 'Other',
}

export const ROLE_DESCRIPTIONS: Record<Role, string> = {
  exposure: 'The cause whose effect you want to estimate.',
  outcome: 'The effect you want to estimate.',
  latent: 'A variable you did not or cannot measure.',
  adjusted:
    'A variable you control for in the analysis, by stratifying or adding it to the model.',
  selected:
    'A variable the study population was selected on, such as hospital admission.',
  other: 'Any other variable in the model.',
}

export const TYPE_LABELS: Record<NodeType, string> = {
  quantitative: 'Quantitative',
  ordinal: 'Ordinal',
  nominal: 'Nominal',
}

export const SUBTYPE_LABELS: Record<Subtype, string> = {
  continuous: 'Continuous',
  discrete: 'Discrete',
}

export const FIELD_TIPS = {
  role: "Role: the part this variable plays in your causal question. The circle's color shows the role on the canvas.",
  type: 'Type: how the variable is measured, as LOINC describes it. Ordinal and nominal variables have levels; quantitative variables can have a unit.',
  subtype:
    'Subtype: whether a quantitative variable takes any value (continuous) or whole numbers, such as a count (discrete). Optional.',
  levels:
    'Levels: the values an ordinal or nominal variable can take. For ordinal variables, list them from lowest to highest.',
  unit: 'Unit: the unit a quantitative variable is measured in, written the standard way (UCUM), such as g, a for years or mg/dL. The label is your own wording.',
  codes:
    'Codes: the standard medical codes this variable stands for, such as a LOINC code for a lab value. Others use them to match the variable to their own data.',
  evidence:
    'Evidence: references that support this edge, such as PMID:123 or doi:10.1000/xyz. One reference per line.',
  note: 'Note: why you drew this edge, or what is uncertain about it.',
  simulation:
    'Simulation: optional details for generating synthetic data from this DAG. Other tools read them from the GraphCreator file.',
  shares:
    'Shares: how common each level is in the population, such as 12% with diabetes. For a variable with causes, the overall shares you expect.',
  form: "Functional form: how this variable's causes combine. Linear effects add up, smooth effects curve, threshold effects switch at cut-offs.",
  sign: 'Sign: whether the cause raises (positive) or lowers (negative) the effect. A nominal cause gets one sign per level, compared with the average over its levels.',
  strength:
    'Strength: how large the effect is, from small to large. A simulator turns these bands into effect sizes.',
} as const satisfies Record<string, string>

export type FieldTip = keyof typeof FIELD_TIPS

export const SIGN_LABELS: Record<Sign, string> = {
  positive: 'Positive',
  negative: 'Negative',
}

export const STRENGTH_LABELS: Record<Strength, string> = {
  small: 'Small',
  medium: 'Medium',
  large: 'Large',
}

export const STRENGTH_DESCRIPTIONS: Record<Strength, string> = {
  small: 'A weak effect, about 0.1 to 0.3 on a standardized scale.',
  medium: 'A moderate effect, about 0.3 to 0.6.',
  large: 'A strong effect, about 0.6 to 1.',
}

export const FORM_LABELS: Record<Form, string> = {
  linear: 'Linear',
  smooth: 'Smooth',
  threshold: 'Threshold',
}

export const FORM_DESCRIPTIONS: Record<Form, string> = {
  linear: 'Effects add up in straight lines.',
  smooth: 'Effects curve: they can grow, level off or bend.',
  threshold:
    'Effects switch at cut-offs, such as a risk that jumps above an age.',
}

export const PANEL_HELP: {
  title: string
  rows: readonly { action: string; how: string }[]
} = {
  title: 'Nothing selected.',
  rows: [
    { action: 'Add a node', how: 'Double-click the canvas or press N' },
    { action: 'Connect', how: 'Drag from the rim of a circle, or press C' },
    { action: 'Delete', how: 'Select, then press Delete' },
    { action: 'Select several', how: 'Shift-click' },
    { action: 'Undo', how: 'Press Ctrl+Z' },
  ],
}

export const ANALYSIS_TITLES: Record<AnalysisKey, string> = {
  report: 'Report',
  adjustment: 'Adjustment sets',
  paths: 'Paths',
  instruments: 'Instruments',
  independencies: 'Independencies',
}

export function joinNames(names: string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

function setText(names: string[]): string {
  return names.length === 0 ? '(empty set)' : names.join(', ')
}

export const ANALYSIS_TEXT = {
  noExposureOrOutcome:
    'Mark at least one exposure and one outcome to see the analysis.',
  switchLabel: (title: string) => `Show ${title.toLowerCase()}`,
  count: (n: number) => `(${n})`,
  set: setText,
  showAll: (n: number) => `Show all ${n}`,

  totalEffect: (xs: string[], ys: string[]) =>
    `Total effect of ${joinNames(xs)} on ${joinNames(ys)}.`,
  noAdjustmentNeeded: 'No adjustment is needed, as implied by this DAG.',
  zSufficient: (zs: string[]) =>
    `Your adjusted set (${zs.join(', ')}) is sufficient, as implied by this DAG.`,
  zNotSufficient: (zs: string[]) =>
    `Your adjusted set (${zs.length === 0 ? 'empty' : zs.join(', ')}) is not sufficient, as implied by this DAG.`,
  zForbidden: (names: string[]) =>
    `${joinNames(names)} lie on or after a causal path from the exposure; adjusting for them can block or bias the effect.`,
  selectionBias: (names: string[]) =>
    `Selecting on ${joinNames(names)} biases the effect, and no adjustment set can remove that bias.`,
  noSufficientSet: 'No set of observed variables is sufficient.',
  selected: (names: string[]) =>
    `Always conditioned on (selected): ${joinNames(names)}.`,
  latent: (names: string[]) =>
    names.length === 0 ? 'Latent: none.' : `Latent: ${joinNames(names)}.`,
  unmeasuredQuestion: 'Are there unmeasured common causes you should add?',

  setsIntro: 'Minimal sufficient adjustment sets, as implied by this DAG:',
  useThisSet: 'Use this set',
  inUse: 'In use',
  setsTruncated: `Showing the first ${MAX_SETS} sets.`,

  pathTag: (kind: PathKind, open: boolean) =>
    `${kind} · ${open ? 'open' : 'closed'}`,
  pathsTruncated: `There are more than ${PATH_LIMIT} paths, too many to list or highlight.`,
  noPaths: 'No paths connect the exposure and the outcome.',

  instrument: (name: string, given: string[]) =>
    given.length === 0 ? name : `${name} | ${given.join(', ')}`,
  instrumentsNeedSingle:
    'Instruments need exactly one exposure and one outcome.',
  noInstruments: 'No instruments, as implied by this DAG.',

  independenciesIntro:
    'Independencies implied by this DAG, which you can test in your data:',
  independence: (a: string, b: string, given: string[]) =>
    given.length === 0 ? `${a} ⫫ ${b}` : `${a} ⫫ ${b} | ${given.join(', ')}`,
  noIndependencies: 'This DAG implies no testable independencies.',
} as const

export const GRAPH_LOCK = {
  label: 'Lock graph',
  tip: 'Lock graph: nothing in the graph can be changed. Variables, edges and their positions stay as they are.',
  note: 'This graph is locked. Unlock it in the sidebar to make changes.',
  reason: 'Not available while the graph is locked.',
} as const

export const CODES = {
  title: 'Codes',
  suggestedFor: (name: string) => `Suggested for "${name}"`,
  add: 'Add',
  addSuggested: (code: string) => `Add ${code}`,
  more: 'More…',
  findCode: 'Find a code',
  removeCode: (name: string) => `Remove code ${name}`,
  makePrimary: 'Make primary',
  sentNote:
    "Names and search words are sent to the US National Library of Medicine to find codes. Do not enter patient data. LOINC codes may also be sent to HL7's terminology server.",
  statusOk: 'Checked',
  statusPending: 'Checking…',
  statusUnchecked:
    'Could not reach the code service, so this code is not checked.',
  statusFormatOnly:
    'Checked for its form only; this code system cannot be looked up.',

  dialogTitle: (name: string) => `Find a code for "${name}"`,
  dialogIntro:
    'A code says which standard measurement this variable is, so others can match it to their own data.',
  searchLabel: 'Search for a measurement',
  resultsTitle: 'Measurements',
  kindNumeric: 'number',
  kindCoded: 'choice from a list',
  noResults: (terms: string) =>
    `No measurements found for "${terms}". Try other words, or enter a code by hand.`,
  unreachable:
    'Could not reach the code service. Check your connection and try again.',
  knowTheCode: 'Know the code already?',
  byHand: 'Enter a code by hand',
  backToSearch: 'Back to search',
  system: 'System',
  otherSystem: 'Other (URI)',
  systemUri: 'System URI',
  code: 'Code',
  label: 'Label (optional)',
  addCode: 'Add code',
  formatProblem: (reason: string) => `This ${reason}.`,
  duplicate: 'This variable already has that code.',
  systemUriProblem: 'A system URI starts with http:// or https://.',
  dialogSentNote:
    "Search words are sent to the US National Library of Medicine. Do not enter patient data. LOINC codes may also be sent to HL7's terminology server.",
  added: (code: string) => `Added LOINC ${code}.`,
  addedByHand: (system: string, code: string) => `Added ${system} ${code}.`,
  addedTypeAndUnit: (code: string, type: string, unit: string) =>
    `Added LOINC ${code}. Set the type to ${type} and the unit to ${unit}.`,
  addedType: (code: string, type: string) =>
    `Added LOINC ${code}. Set the type to ${type}.`,
  addedUnit: (code: string, unit: string) =>
    `Added LOINC ${code}. Set the unit to ${unit}.`,

  unitTitle: 'Unit',
  unitCode: 'UCUM code',
  unitLabel: 'Label (optional)',
  unitPlaceholder: 'e.g. g, a, mg/dL',
  unitFix: (ucum: string, label: string) =>
    `Use "${ucum}" and keep "${label}" as the label`,
  unitNoFix: 'Not a UCUM unit. Type a name, such as milligram, to find one.',
  unitNoResults: (terms: string) => `No unit found for "${terms}".`,
  unitUnchecked:
    'Could not reach the unit service, so this unit is not checked.',

  loincNotice:
    'This material contains content from LOINC (http://loinc.org). LOINC is copyright © Regenstrief Institute, Inc. and the LOINC Committee and is available at no cost under the license at http://loinc.org/license.',
  ucumNotice:
    'UCUM codes: Copyright © Regenstrief Institute, Inc. All rights reserved. Licensed under the UCUM License (https://ucum.org/license).',
} as const

export const DISPLAY_TITLE = 'Display'

export const DISPLAY_LABELS: Record<DisplayKey, string> = {
  signs: 'Signs',
  signColors: 'Sign colors',
  strength: 'Strength',
  forms: 'Forms',
  types: 'Variable types',
  dashedLatent: 'Dashed latent',
}

export const DISPLAY_TIPS: Record<'title' | DisplayKey, string> = {
  title:
    'Display: what the canvas and exported images show besides names, roles and edges. These settings are kept in this browser, not in the graph.',
  signs: 'Signs: a +, − or ± badge in the middle of each edge with a sign.',
  signColors:
    'Sign colors: edges with a positive sign turn green, negative ones red, and mixed or unsigned ones black.',
  strength: 'Strength: edges with a medium or large effect are drawn thicker.',
  forms:
    'Forms: a small badge on each variable with a functional form: a line for linear, a curve for smooth, a step for threshold.',
  types:
    'Variable types: a small letter on each typed variable: Q quantitative, O ordinal, N nominal.',
  dashedLatent:
    'Dashed latent: latent variables get a dashed outline, a common way to mark unmeasured variables.',
}

export const LEGEND_LABELS: Record<
  'positive' | 'negative' | 'mixed' | 'noSign' | Strength | 'noStrength',
  string
> = {
  positive: 'Positive effect',
  negative: 'Negative effect',
  mixed: 'Mixed effects',
  noSign: 'No sign',
  small: 'Small effect',
  medium: 'Medium effect',
  large: 'Large effect',
  noStrength: 'No strength',
}

export const EXPORT_DESCRIPTION =
  'The image shows the graph as on the canvas, with the Display options of the Edit panel, and an optional legend.'

export const MARK_LABELS = {
  form: (form: Form) => `Functional form: ${FORM_LABELS[form]}`,
  type: (type: NodeType) => `Variable type: ${TYPE_LABELS[type]}`,
} as const
