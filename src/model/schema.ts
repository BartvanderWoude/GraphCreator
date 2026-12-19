import { z } from 'zod'

export const SCHEMA_ID = 'graphcreator/0.2'
export const KNOWN_SCHEMAS = ['graphcreator/0.1', 'graphcreator/0.2'] as const

export const ROLES = [
  'exposure',
  'outcome',
  'latent',
  'adjusted',
  'selected',
  'other',
] as const
export const NODE_TYPES = ['quantitative', 'ordinal', 'nominal'] as const
export const LEVELED_TYPES = ['ordinal', 'nominal'] as const
export const SUBTYPES = ['continuous', 'discrete'] as const

export type Role = (typeof ROLES)[number]
export type NodeType = (typeof NODE_TYPES)[number]
export type Subtype = (typeof SUBTYPES)[number]

export const SIGNS = ['positive', 'negative'] as const
export const STRENGTHS = ['small', 'medium', 'large'] as const
export const FORMS = ['linear', 'smooth', 'threshold'] as const

export type Sign = (typeof SIGNS)[number]
export type Strength = (typeof STRENGTHS)[number]
export type Form = (typeof FORMS)[number]
export type EdgeSign = Sign | Record<string, Sign>

export const CODE_SYSTEMS = [
  'loinc',
  'snomed',
  'icd-10-gm',
  'icd-10',
  'atc',
  'atc-de',
] as const
export type CodeSystem = (typeof CODE_SYSTEMS)[number]

export function isLeveledType(t: NodeType | undefined): boolean {
  return t !== undefined && (LEVELED_TYPES as readonly string[]).includes(t)
}

export function isQuantitative(t: NodeType | undefined): boolean {
  return t === 'quantitative'
}

export function fromVarType(
  value: unknown,
): { type: NodeType; subtype?: Subtype } | null {
  switch (value) {
    case 'categorical':
      return { type: 'nominal' }
    case 'ordinal':
      return { type: 'ordinal' }
    case 'continuous':
      return { type: 'quantitative', subtype: 'continuous' }
    case 'discrete':
      return { type: 'quantitative', subtype: 'discrete' }
    default:
      return null
  }
}

const FileCodeSchema = z.strictObject({
  system: z.string(),
  code: z.string(),
  display: z.string().optional(),
  version: z.string().optional(),
})

const FileNodeSchema = z.strictObject({
  name: z.string(),
  role: z.enum(ROLES).default('other'),
  type: z.enum(NODE_TYPES).optional(),
  subtype: z.enum(SUBTYPES).optional(),
  levels: z.array(z.string()).optional(),
  shares: z.array(z.number()).optional(),
  description: z.string().optional(),
  codes: z.array(FileCodeSchema).optional(),
  unit: z.string().optional(),
  unit_label: z.string().optional(),
  form: z.enum(FORMS).optional(),
  pos: z.tuple([z.number(), z.number()]).optional(),
})

const FileEdgeSchema = z.strictObject({
  from: z.string(),
  to: z.string(),
  sign: z
    .union([z.enum(SIGNS), z.record(z.string(), z.enum(SIGNS))])
    .optional(),
  strength: z.enum(STRENGTHS).optional(),
  evidence: z.array(z.string()).default([]),
  note: z.string().optional(),
})

export const GraphFileSchema = z.strictObject({
  schema: z.enum(KNOWN_SCHEMAS),
  name: z.string().optional(),
  locked: z.boolean().optional(),
  nodes: z.array(FileNodeSchema).default([]),
  edges: z.array(FileEdgeSchema).default([]),
})

export type GraphFile = z.infer<typeof GraphFileSchema>
