import { updateNode, type GEdge, type GNode, type Graph } from './graph'
import type { EdgeSign, Sign } from './schema'

export type SignShape = 'single' | 'child-levels' | 'parent-levels' | 'none'

export function hasThreeOrMoreClasses(node: GNode): boolean {
  return node.type === 'nominal' && (node.levels?.length ?? 0) >= 3
}

export function hasClasses(node: GNode): boolean {
  return node.type === 'nominal' && (node.levels?.length ?? 0) >= 2
}

function endpoints(
  graph: Graph,
  edge: GEdge,
): { parent: GNode | undefined; child: GNode | undefined } {
  return {
    parent: graph.nodes.find((n) => n.id === edge.source),
    child: graph.nodes.find((n) => n.id === edge.target),
  }
}

export function signShape(graph: Graph, edge: GEdge): SignShape {
  const { parent, child } = endpoints(graph, edge)
  const parentMany = parent !== undefined && hasThreeOrMoreClasses(parent)
  const childMany = child !== undefined && hasThreeOrMoreClasses(child)
  if (parentMany && childMany) return 'none'
  if (childMany) return 'child-levels'
  if (parent !== undefined && hasClasses(parent)) return 'parent-levels'
  return 'single'
}

export function signLevelsNode(graph: Graph, edge: GEdge): GNode | undefined {
  const shape = signShape(graph, edge)
  const { parent, child } = endpoints(graph, edge)
  if (shape === 'child-levels') return child
  if (shape === 'parent-levels') return parent
  return undefined
}

export function signLevelMap(
  graph: Graph,
  edge: GEdge,
): Record<string, Sign> | undefined {
  const sign = edge.sign
  if (sign === undefined) return undefined
  const shape = signShape(graph, edge)
  if (shape !== 'child-levels' && shape !== 'parent-levels') return undefined
  if (typeof sign !== 'string') return sign
  if (shape !== 'parent-levels') return undefined
  const levels = signLevelsNode(graph, edge)?.levels ?? []
  if (levels.length !== 2) return undefined
  return Object.fromEntries([[levels[1], sign]])
}

export function signFits(graph: Graph, edge: GEdge): boolean {
  const sign = edge.sign
  if (sign === undefined) return true
  const shape = signShape(graph, edge)
  if (shape === 'none') return false
  if (shape === 'single') return typeof sign === 'string'
  return signLevelMap(graph, edge) !== undefined
}

export function signBadge(
  sign: EdgeSign | undefined,
): 'positive' | 'negative' | 'mixed' | undefined {
  if (sign === undefined) return undefined
  if (typeof sign === 'string') return sign
  const values = new Set<Sign>(Object.values(sign))
  if (values.size === 0) return undefined
  if (values.size > 1) return 'mixed'
  return [...values][0]
}

function round4(x: number): number {
  return Math.round(x * 10_000) / 10_000
}

export function equalShares(n: number): number[] {
  if (n < 1) return []
  const share = round4(1 / n)
  const shares = Array.from({ length: n - 1 }, () => share)
  return [...shares, round4(1 - share * (n - 1))]
}

export function sharesTotal(shares: number[]): number {
  return shares.reduce((sum, s) => sum + s, 0)
}

export function setLevels(
  graph: Graph,
  nodeId: string,
  levels: string[],
  origin: (number | null)[],
): Graph {
  if (origin.length !== levels.length) {
    throw new Error('setLevels: origin and levels must have the same length.')
  }
  const node = graph.nodes.find((n) => n.id === nodeId)
  if (!node) return graph
  const oldLevels = node.levels ?? []

  const patch: Partial<Omit<GNode, 'id' | 'name'>> = { levels: [...levels] }
  if (node.shares !== undefined && levels.length > 0) {
    const oldShares = node.shares
    patch.shares = origin.map((o) => (o === null ? 0 : (oldShares[o] ?? 0)))
  }
  const withLevels = updateNode(graph, nodeId, patch)

  const edges = graph.edges.map((edge) => {
    if (edge.source !== nodeId && edge.target !== nodeId) return edge
    const sign = edge.sign
    if (sign === undefined || typeof sign === 'string') return edge
    if (signLevelsNode(graph, edge)?.id !== nodeId) return edge
    const old = new Map(Object.entries(sign))
    const next = new Map<string, Sign>()
    levels.forEach((level, i) => {
      const o = origin[i]
      if (o === null || o === undefined) return
      const oldLevel = oldLevels[o]
      if (oldLevel === undefined) return
      const value = old.get(oldLevel)
      if (value !== undefined && !next.has(level)) next.set(level, value)
    })
    const known = new Set(oldLevels)
    for (const [key, value] of old) {
      if (!known.has(key) && !next.has(key)) next.set(key, value)
    }
    if (next.size === 0) {
      const { sign: _removed, ...rest } = edge
      void _removed
      return rest
    }
    return { ...edge, sign: Object.fromEntries(next) }
  })
  return { ...withLevels, edges }
}

export function hasSimulationDetails(item: GNode | GEdge): boolean {
  const fields = item as Partial<GNode & GEdge>
  return (
    fields.shares !== undefined ||
    fields.form !== undefined ||
    fields.subtype !== undefined ||
    fields.sign !== undefined ||
    fields.strength !== undefined
  )
}
