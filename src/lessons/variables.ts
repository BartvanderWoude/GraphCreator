import type { NodeType, Subtype } from '@/model/schema'
import { nodeNamed, practiceGraph, roleIs } from './helpers'
import type { Lesson, LessonContext } from './types'

const PRACTICE = `schema: graphcreator/0.2
name: Smoking and birth weight
nodes:
  - { name: Maternal smoking, pos: [0, 0] }
  - { name: Birth weight, pos: [300, 0] }
  - { name: SES, pos: [150, -140] }
  - { name: Genetic factors, pos: [150, 140] }
edges:
  - { from: SES, to: Maternal smoking }
  - { from: SES, to: Birth weight }
  - { from: Maternal smoking, to: Birth weight }
  - { from: Genetic factors, to: Birth weight }
`

function typeIs(ctx: LessonContext, name: string, type: NodeType): boolean {
  return nodeNamed(ctx.graph, name)?.type === type
}

function subtypeIs(
  ctx: LessonContext,
  name: string,
  subtype: Subtype,
): boolean {
  return nodeNamed(ctx.graph, name)?.subtype === subtype
}

function unitIs(ctx: LessonContext, name: string, unit: string): boolean {
  const value = nodeNamed(ctx.graph, name)?.unit
  return value?.trim().toLowerCase() === unit.toLowerCase()
}

function levelsAre(
  ctx: LessonContext,
  name: string,
  levels: string[],
): boolean {
  const value = nodeNamed(ctx.graph, name)?.levels
  return (
    value !== undefined &&
    value.length === levels.length &&
    value.every((l, i) => l.trim().toLowerCase() === levels[i].toLowerCase())
  )
}

function hasDescription(ctx: LessonContext, name: string): boolean {
  return Boolean(nodeNamed(ctx.graph, name)?.description?.trim())
}

export const variablesLesson: Lesson = {
  id: 'variables',
  title: 'Describing your variables',
  summary: 'Roles, variable types, levels, units and descriptions.',
  track: 'app',
  sample: () => practiceGraph(PRACTICE),
  steps: [
    {
      title: 'The exposure',
      body: 'Every circle is a variable in your causal question. Its role says what part it plays, and its color shows the role. The exposure is the cause whose effect you want to estimate.',
      keyIdea: 'Start every DAG by marking the exposure and the outcome.',
      task: 'Select Maternal smoking and set its role to Exposure.',
      check: (ctx) => roleIs(ctx, 'Maternal smoking', 'exposure'),
      pointer: [{ node: 'Maternal smoking', label: 'The cause' }],
    },
    {
      title: 'The outcome',
      body: "The outcome is the effect you want to estimate. Here it is the baby's birth weight.",
      task: 'Set the role of Birth weight to Outcome.',
      check: (ctx) => roleIs(ctx, 'Birth weight', 'outcome'),
      pointer: [{ node: 'Birth weight', label: 'The effect' }],
    },
    {
      title: 'Unmeasured variables',
      body: 'Some causes matter even though no study measured them. Mark them Latent, so the analysis never relies on them.',
      keyIdea:
        'Leaving an unmeasured cause out of the DAG hides an assumption; drawing it as latent shows it.',
      task: 'Set the role of Genetic factors to Latent.',
      check: (ctx) => roleIs(ctx, 'Genetic factors', 'latent'),
      pointer: [{ node: 'Genetic factors', label: 'Not measured' }],
    },
    {
      title: 'Variable types',
      body: 'The type says how a variable is measured, as the medical standard LOINC describes it, and a small warning dot marks variables without one. Quantitative means a measured number, ordinal means ordered categories, and nominal means categories without an order. Birth weight is a number measured in grams, so it is quantitative.',
      task: 'Set the type of Birth weight to Quantitative and its unit to g.',
      check: (ctx) =>
        typeIs(ctx, 'Birth weight', 'quantitative') &&
        unitIs(ctx, 'Birth weight', 'g'),
    },
    {
      title: 'Levels',
      body: 'Ordinal and nominal variables take a fixed set of values, called levels. For an ordinal variable, list the levels from lowest to highest.',
      task: 'Make SES ordinal with the levels low, mid and high.',
      check: (ctx) =>
        typeIs(ctx, 'SES', 'ordinal') &&
        levelsAre(ctx, 'SES', ['low', 'mid', 'high']),
      pointer: [{ node: 'SES', label: 'Ordinal' }],
    },
    {
      title: 'Subtype',
      body: 'A quantitative variable can also have a subtype, which tells a simulator what numbers to generate. Continuous means any value, such as a weight; discrete means whole numbers, such as a count of visits. LOINC does not make this distinction, so the subtype is an optional simulation detail.',
      task: 'Give Birth weight the subtype Continuous in its Simulation section.',
      check: (ctx) => subtypeIs(ctx, 'Birth weight', 'continuous'),
      pointer: [{ node: 'Birth weight', label: 'Any value' }],
    },
    {
      title: 'Descriptions',
      body: 'A description says exactly what was measured and how. Readers of your paper need it to judge the DAG.',
      task: 'Give Maternal smoking a description, such as Self-reported during pregnancy.',
      check: (ctx) => hasDescription(ctx, 'Maternal smoking'),
    },
    {
      title: 'Done',
      body: 'Roles, types, subtypes, levels, units and descriptions are all kept in the GraphCreator file. Your own graph comes back when you finish.',
    },
  ],
}
