import { findPath } from './cycle'
import type { Result } from './result'
import {
  isLeveledType,
  isQuantitative,
  type EdgeSign,
  type Form,
  type NodeType,
  type Role,
  type Strength,
  type Subtype,
} from './schema'

export { findCycle, findPath } from './cycle'

export interface Position {
  x: number
  y: number
}

export interface NodeCode {
  system: string
  code: string
  display?: string
  version?: string
}

export interface GNode {
  id: string
  name: string
  role: Role
  type?: NodeType
  subtype?: Subtype
  levels?: string[]
  description?: string
  codes?: NodeCode[]
  unit?: string
  unitLabel?: string
  shares?: number[]
  form?: Form
  pos: Position
}

export interface GEdge {
  id: string
  source: string
  target: string
  evidence: string[]
  note?: string
  sign?: EdgeSign
  strength?: Strength
}

export interface Graph {
  name?: string
  locked?: boolean
  nodes: GNode[]
  edges: GEdge[]
}

export type EdgeCheck =
  | { ok: true }
  | {
      ok: false
      reason: 'self' | 'duplicate' | 'cycle' | 'locked'
      message: string
      cycle?: string[]
    }

export function newId(prefix: 'n' | 'e', existing: Iterable<string>): string {
  const taken = new Set(existing)
  let i = 1
  while (taken.has(`${prefix}${i}`)) i++
  return `${prefix}${i}`
}

export function emptyGraph(): Graph {
  return { nodes: [], edges: [] }
}

export function defaultNodeName(graph: Graph): string {
  const taken = new Set(graph.nodes.map((n) => n.name.trim()))
  let i = 1
  while (taken.has(`Node ${i}`)) i++
  return `Node ${i}`
}

function nodeName(graph: Graph, id: string): string {
  const node = graph.nodes.find((n) => n.id === id)
  if (!node) throw new Error(`Unknown node id "${id}".`)
  return node.name
}

function optionalText(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value
}

function cleanCodes(codes: NodeCode[] | undefined): NodeCode[] | undefined {
  if (codes === undefined || codes.length === 0) return undefined
  return codes.map((c) => {
    const code: NodeCode = { system: c.system.trim(), code: c.code.trim() }
    const display = optionalText(c.display)
    if (display !== undefined) code.display = display
    const version = optionalText(c.version)
    if (version !== undefined) code.version = version
    return code
  })
}

export function addNode(
  graph: Graph,
  init: { pos: Position; name?: string },
): { graph: Graph; node: GNode } {
  const node: GNode = {
    id: newId(
      'n',
      graph.nodes.map((n) => n.id),
    ),
    name: init.name?.trim() || defaultNodeName(graph),
    role: 'other',
    pos: { ...init.pos },
  }
  return { graph: { ...graph, nodes: [...graph.nodes, node] }, node }
}

export function renameNode(
  graph: Graph,
  nodeId: string,
  newName: string,
): Result<Graph> {
  const name = newName.trim()
  if (name === '')
    return { ok: false, errors: [{ message: 'A node needs a name.' }] }
  if (graph.nodes.some((n) => n.id !== nodeId && n.name.trim() === name)) {
    return {
      ok: false,
      errors: [{ message: `There is already a node called "${name}".` }],
    }
  }
  return {
    ok: true,
    value: {
      ...graph,
      nodes: graph.nodes.map((n) => (n.id === nodeId ? { ...n, name } : n)),
    },
    warnings: [],
  }
}

export function updateNode(
  graph: Graph,
  nodeId: string,
  patch: Partial<Omit<GNode, 'id' | 'name'>>,
): Graph {
  return {
    ...graph,
    nodes: graph.nodes.map((n) => {
      if (n.id !== nodeId) return n
      const next: GNode = { ...n, ...patch }
      if ('description' in patch)
        next.description = optionalText(patch.description)
      if ('unit' in patch) next.unit = optionalText(patch.unit)
      if ('levels' in patch && !('shares' in patch)) delete next.shares
      if (!isLeveledType(next.type)) {
        delete next.levels
        delete next.shares
      }
      if (next.levels === undefined) delete next.shares
      if ('unitLabel' in patch) next.unitLabel = optionalText(patch.unitLabel)
      if (!isQuantitative(next.type)) {
        delete next.unit
        delete next.unitLabel
        delete next.subtype
      }
      if (next.unit === undefined) delete next.unitLabel
      if ('codes' in patch) next.codes = cleanCodes(patch.codes)
      for (const key of [
        'type',
        'subtype',
        'levels',
        'description',
        'codes',
        'unit',
        'unitLabel',
        'shares',
        'form',
      ] as const) {
        if (key in next && next[key] === undefined) delete next[key]
      }
      return next
    }),
  }
}

export function removeNodes(graph: Graph, nodeIds: string[]): Graph {
  const gone = new Set(nodeIds)
  return {
    ...graph,
    nodes: graph.nodes.filter((n) => !gone.has(n.id)),
    edges: graph.edges.filter(
      (e) => !gone.has(e.source) && !gone.has(e.target),
    ),
  }
}

export function moveNode(graph: Graph, nodeId: string, pos: Position): Graph {
  return {
    ...graph,
    nodes: graph.nodes.map((n) =>
      n.id === nodeId ? { ...n, pos: { ...pos } } : n,
    ),
  }
}

export function canAddEdge(
  graph: Graph,
  source: string,
  target: string,
): EdgeCheck {
  nodeName(graph, source)
  nodeName(graph, target)
  if (source === target) {
    return {
      ok: false,
      reason: 'self',
      message: 'A node cannot point to itself.',
    }
  }
  if (graph.edges.some((e) => e.source === source && e.target === target)) {
    return {
      ok: false,
      reason: 'duplicate',
      message: 'This edge already exists.',
    }
  }
  const back = findPath(graph, target, source)
  if (back) {
    const cycle = [source, ...back]
    return {
      ok: false,
      reason: 'cycle',
      message: `${cycle.map((id) => nodeName(graph, id)).join(' → ')} would form a cycle.`,
      cycle,
    }
  }
  return { ok: true }
}

export function addEdge(
  graph: Graph,
  source: string,
  target: string,
): Result<Graph> {
  const check = canAddEdge(graph, source, target)
  if (!check.ok) return { ok: false, errors: [{ message: check.message }] }
  const edge: GEdge = {
    id: newId(
      'e',
      graph.edges.map((e) => e.id),
    ),
    source,
    target,
    evidence: [],
  }
  return {
    ok: true,
    value: { ...graph, edges: [...graph.edges, edge] },
    warnings: [],
  }
}

function noSign(sign: EdgeSign | undefined): boolean {
  return (
    sign === undefined ||
    (typeof sign === 'object' && Object.keys(sign).length === 0)
  )
}

export function updateEdge(
  graph: Graph,
  edgeId: string,
  patch: Partial<Pick<GEdge, 'evidence' | 'note' | 'sign' | 'strength'>>,
): Graph {
  return {
    ...graph,
    edges: graph.edges.map((e) => {
      if (e.id !== edgeId) return e
      const next: GEdge = { ...e, ...patch }
      if (patch.evidence) next.evidence = [...patch.evidence]
      if ('note' in patch) {
        const note = optionalText(patch.note)
        if (note === undefined) delete next.note
        else next.note = note
      }
      if ('sign' in patch) {
        if (noSign(patch.sign)) delete next.sign
        else if (typeof patch.sign === 'object') next.sign = { ...patch.sign }
      }
      if ('strength' in patch && patch.strength === undefined)
        delete next.strength
      return next
    }),
  }
}

export function removeEdges(graph: Graph, edgeIds: string[]): Graph {
  const gone = new Set(edgeIds)
  return { ...graph, edges: graph.edges.filter((e) => !gone.has(e.id)) }
}
