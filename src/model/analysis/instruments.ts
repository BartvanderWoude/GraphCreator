import type { Graph } from '../graph'
import { properCausalNodes } from './adjustment'
import { ancestors, dConnected, descendants, withoutEdges } from './dsep'
import type { Instrument, NodeSet, Roles } from './types'

/**
 * NEAREST-SEPARATOR and ANCESTRAL-INSTRUMENT from van der Zander, Textor & Liśkiewicz (2015),
 * https://www.ijcai.org/Abstract/15/457, generalised to the total effect: the proper back-door
 * graph `G^pbd` stands in for the paper's `G_c`, and the descendants of the proper causal paths
 * and of Y for the paper's descendants of Y.
 */
export function instrumentalVariables(
  graph: Graph,
  roles: Roles,
): Instrument[] | 'needs-single' {
  if (roles.x.length !== 1 || roles.y.length !== 1) return 'needs-single'
  const [x] = roles.x
  const [y] = roles.y
  const selected = new Set(roles.s)
  const pcp = properCausalNodes(graph, [x], [y])
  const forbidden = descendants(graph, [...pcp, y])
  const pbd = withoutEdges(graph, (e) => e.source === x && pcp.has(e.target))
  const measured = new Set(
    roles.observed.filter((v) => !selected.has(v) && !forbidden.has(v)),
  )

  const result: Instrument[] = []
  for (const i of roles.observed) {
    if (i === x || i === y || selected.has(i)) continue
    const w = nearestSeparator(pbd, y, i, measured, selected)
    if (w === null) continue
    if (w.has(x)) continue
    if (!dConnected(graph, [i], [x], [...w, ...selected])) continue
    result.push({ instrument: i, given: inGraphOrder(graph, w) })
  }
  return result
}

function nearestSeparator(
  graph: Graph,
  y: string,
  z: string,
  measured: Set<string>,
  conditioned: Set<string>,
): Set<string> | null {
  const moral = moralGraph(
    graph,
    ancestors(graph, [y, z, ...conditioned]),
    conditioned,
  )
  const neighbours = (v: string) => moral.get(v) ?? new Set<string>()

  const frontier = new Set<string>()
  const seen = new Set([y])
  const stack = [y]
  while (stack.length > 0) {
    const v = stack.pop() as string
    for (const w of neighbours(v)) {
      if (w === z) return null
      if (seen.has(w)) continue
      seen.add(w)
      if (measured.has(w)) frontier.add(w)
      else stack.push(w)
    }
  }

  const result = new Set<string>()
  const fromZ = new Set([z])
  const queue = [z]
  while (queue.length > 0) {
    const v = queue.pop() as string
    for (const w of neighbours(v)) {
      if (frontier.has(w)) result.add(w)
      else if (w !== y && !fromZ.has(w)) {
        fromZ.add(w)
        queue.push(w)
      }
    }
  }

  if (dConnected(graph, [z], [y], [...result, ...conditioned])) return null
  return result
}

function moralGraph(
  graph: Graph,
  nodes: Set<string>,
  removed: Set<string>,
): Map<string, Set<string>> {
  const adj = new Map<string, Set<string>>()
  for (const v of nodes) if (!removed.has(v)) adj.set(v, new Set())
  const link = (a: string, b: string) => {
    if (a === b) return
    const as = adj.get(a)
    const bs = adj.get(b)
    if (!as || !bs) return
    as.add(b)
    bs.add(a)
  }
  const parentsOf = new Map<string, string[]>()
  for (const e of graph.edges) {
    if (!nodes.has(e.target) || !nodes.has(e.source)) continue
    link(e.source, e.target)
    const ps = parentsOf.get(e.target) ?? []
    ps.push(e.source)
    parentsOf.set(e.target, ps)
  }
  for (const ps of parentsOf.values()) {
    for (let a = 0; a < ps.length; a++) {
      for (let b = a + 1; b < ps.length; b++) link(ps[a], ps[b])
    }
  }
  return adj
}

function inGraphOrder(graph: Graph, keep: Set<string>): NodeSet {
  return graph.nodes.filter((n) => keep.has(n.id)).map((n) => n.id)
}
