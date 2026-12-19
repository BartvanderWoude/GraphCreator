import { edgeNamed, hasEvent, practiceGraph, selectedEdgeIs } from './helpers'
import type { Lesson, LessonContext } from './types'

const PRACTICE = `schema: graphcreator/0.2
name: Smoking and birth weight
nodes:
  - { name: Maternal smoking, role: exposure, type: nominal, levels: [never, former, current], pos: [0, 0] }
  - { name: Birth weight, role: outcome, type: quantitative, subtype: continuous, unit: g, pos: [300, 0] }
  - { name: SES, type: ordinal, levels: [low, mid, high], pos: [150, -140] }
  - { name: Genetic factors, role: latent, type: quantitative, subtype: continuous, pos: [150, 140] }
edges:
  - { from: SES, to: Maternal smoking }
  - { from: SES, to: Birth weight }
  - { from: Maternal smoking, to: Birth weight }
  - { from: Genetic factors, to: Birth weight }
`

function hasEvidence(ctx: LessonContext, from: string, to: string): boolean {
  return (edgeNamed(ctx.graph, from, to)?.evidence.length ?? 0) >= 1
}

function hasNote(ctx: LessonContext, from: string, to: string): boolean {
  return Boolean(edgeNamed(ctx.graph, from, to)?.note?.trim())
}

export const arrowsLesson: Lesson = {
  id: 'arrows',
  title: 'Documenting your edges',
  summary: 'Evidence and notes, and why missing edges matter.',
  track: 'app',
  sample: () => practiceGraph(PRACTICE),
  steps: [
    {
      title: 'What an edge claims',
      body: 'An edge says that one variable directly affects another. It is a claim about the world, so it needs a reason.',
      task: 'Click the edge from SES to Maternal smoking.',
      check: (ctx) => selectedEdgeIs(ctx, 'SES', 'Maternal smoking'),
      pointer: [
        { node: 'SES', label: 'From here' },
        { node: 'Maternal smoking', label: 'To here' },
      ],
    },
    {
      title: 'Evidence',
      body: 'Evidence lists the references that support an edge, one per line. A small chip on the edge shows how many there are.',
      task: 'Add a reference to this edge, such as PMID:123.',
      check: (ctx) => hasEvidence(ctx, 'SES', 'Maternal smoking'),
    },
    {
      title: 'Notes',
      body: 'A note says why you drew the edge, or what is uncertain about it.',
      task: 'Add a note to the edge, such as Well established.',
      check: (ctx) => hasNote(ctx, 'SES', 'Maternal smoking'),
    },
    {
      title: 'Missing edges are claims too',
      body: 'There is no edge from Genetic factors to Maternal smoking. That says genes do not affect smoking at all, which is a strong claim.',
      keyIdea:
        'Draw an edge whenever an effect is plausible; leave it out only when you are confident there is none.',
      pointer: [{ node: 'Genetic factors', label: 'No edge out' }],
    },
    {
      title: 'No cycles',
      body: 'A DAG has no cycles: following the edges never leads back to where you started. GraphCreator refuses an edge that would close a cycle and says why.',
      task: 'Try to draw an edge from Birth weight to SES.',
      check: (ctx) => hasEvent(ctx, 'edge-refused', ['cycle']),
      pointer: [{ node: 'Birth weight', label: 'Start here' }],
    },
    {
      title: 'Done',
      body: 'Evidence and notes are kept in the GraphCreator file, and in GML, DOT and networkx JSON. A DAGitty file keeps them only when you include GraphCreator details.',
    },
  ],
}
