import type { Graph } from '../graph'
import { ancestors, dConnected, descendants, withoutEdges } from './dsep'
import {
  MAX_SETS,
  type AdjustmentResult,
  type NodeSet,
  type Roles,
} from './types'

function inGraphOrder(graph: Graph, keep: (id: string) => boolean): NodeSet {
  return graph.nodes.filter((n) => keep(n.id)).map((n) => n.id)
}

function withoutEdgesInto(graph: Graph, xs: NodeSet): Graph {
  const x = new Set(xs)
  return withoutEdges(graph, (e) => x.has(e.target))
}

function withoutEdgesOutOf(graph: Graph, xs: NodeSet): Graph {
  const x = new Set(xs)
  return withoutEdges(graph, (e) => x.has(e.source))
}

export function properCausalNodes(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
): Set<string> {
  const x = new Set(xs)
  const down = descendants(withoutEdgesInto(graph, xs), xs)
  const up = ancestors(withoutEdgesOutOf(graph, xs), ys)
  const result = new Set<string>()
  for (const v of down) if (!x.has(v) && up.has(v)) result.add(v)
  return result
}

export function forbidden(graph: Graph, xs: NodeSet, ys: NodeSet): Set<string> {
  const result = descendants(graph, properCausalNodes(graph, xs, ys))
  for (const x of xs) result.add(x)
  return result
}

export function properBackdoorGraph(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
): Graph {
  const x = new Set(xs)
  const pcp = properCausalNodes(graph, xs, ys)
  return withoutEdges(graph, (e) => x.has(e.source) && pcp.has(e.target))
}

function selectionOk(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
  s: NodeSet,
): boolean {
  if (s.length === 0) return true
  if (dConnected(withoutEdgesInto(graph, xs), ys, s, xs)) return false
  const ancestorsOfS = ancestors(graph, s)
  const cut = withoutEdgesOutOf(graph, xs)
  return xs.every((x) => !ancestorsOfS.has(x) || !dConnected(cut, [x], ys, []))
}

export function isAdjustmentSet(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
  zs: NodeSet,
  s: NodeSet = [],
): boolean {
  const forb = forbidden(graph, xs, ys)
  if (zs.some((z) => forb.has(z))) return false
  const pbd = properBackdoorGraph(graph, xs, ys)
  if (dConnected(pbd, xs, ys, [...zs, ...s])) return false
  return selectionOk(graph, xs, ys, s)
}

function moralWithout(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
  include: NodeSet,
): Map<string, Set<string>> {
  const anc = ancestors(graph, [...xs, ...ys, ...include])
  const adj = new Map<string, Set<string>>()
  for (const n of graph.nodes) if (anc.has(n.id)) adj.set(n.id, new Set())
  const join = (a: string, b: string) => {
    adj.get(a)?.add(b)
    adj.get(b)?.add(a)
  }
  const parentsOf = new Map<string, string[]>()
  for (const e of graph.edges) {
    if (!adj.has(e.source) || !adj.has(e.target)) continue
    join(e.source, e.target)
    const ps = parentsOf.get(e.target)
    if (ps) ps.push(e.source)
    else parentsOf.set(e.target, [e.source])
  }
  for (const ps of parentsOf.values()) {
    for (let i = 0; i < ps.length; i++) {
      for (let j = i + 1; j < ps.length; j++) join(ps[i], ps[j])
    }
  }
  for (const i of include) {
    for (const w of adj.get(i) ?? []) adj.get(w)?.delete(i)
    adj.delete(i)
  }
  return adj
}

function reachedStops(
  adj: Map<string, Set<string>>,
  from: Iterable<string>,
  stops: Set<string>,
): Set<string> {
  const seen = new Set<string>()
  const found = new Set<string>()
  const queue: string[] = []
  for (const v of from) {
    if (adj.has(v) && !seen.has(v)) {
      seen.add(v)
      queue.push(v)
    }
  }
  for (let i = 0; i < queue.length; i++) {
    for (const w of adj.get(queue[i]) ?? []) {
      if (seen.has(w)) continue
      seen.add(w)
      if (stops.has(w)) found.add(w)
      else queue.push(w)
    }
  }
  return found
}

/**
 * FindMinSep from van der Zander, Liśkiewicz & Textor (2019),
 * https://doi.org/10.1016/j.artint.2018.12.006. The paper's listing starts from R ∩ An(X ∪ Y);
 * An(X ∪ Y ∪ I) is used here because with X → W → I ← Y the only separator containing I is
 * {W, I}, and W is not an ancestor of X or Y.
 */
export function findMinSep(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
  include: NodeSet,
  restrict: NodeSet,
): NodeSet | null {
  const adj = moralWithout(graph, xs, ys, include)
  const ends = new Set([...xs, ...ys])
  const candidates = new Set(restrict.filter((v) => adj.has(v) && !ends.has(v)))
  const nearX = reachedStops(adj, xs, candidates)
  const z = reachedStops(adj, ys, nearX)
  const result = new Set([...z, ...include])
  if (dConnected(graph, xs, ys, result)) return null
  return inGraphOrder(graph, (id) => result.has(id))
}

function listMinSeps(
  graph: Graph,
  xs: NodeSet,
  ys: NodeSet,
  include: NodeSet,
  restrict: NodeSet,
  emit: (set: NodeSet) => boolean,
): void {
  const moral = moralWithout(graph, xs, ys, include)
  const ends = new Set([...xs, ...ys])
  const allowed = new Set(restrict)
  const keep = (id: string) => !ends.has(id) && allowed.has(id)

  const kept = inGraphOrder(graph, (id) => moral.has(id) && keep(id))
  const s = kept.length
  const t = s + 1
  const removed = inGraphOrder(graph, (id) => moral.has(id) && !keep(id))
  const number = new Map<string, number>()
  kept.forEach((id, i) => number.set(id, i))
  removed.forEach((id, i) => number.set(id, t + 1 + i))
  const full: number[][] = Array.from(
    { length: t + 1 + removed.length },
    () => [],
  )
  const join = (a: number, b: number) => {
    full[a].push(b)
    full[b].push(a)
  }
  for (const [v, ns] of moral) {
    const a = number.get(v) as number
    for (const w of ns) full[a].push(number.get(w) as number)
  }
  for (const x of xs) {
    const n = number.get(x)
    if (n !== undefined) join(s, n)
  }
  for (const y of ys) {
    const n = number.get(y)
    if (n !== undefined) join(t, n)
  }

  const adj: number[][] = []
  for (let u = 0; u <= t; u++) {
    const seen = new Set<number>([u])
    const queue = [u]
    const near: number[] = []
    for (let i = 0; i < queue.length; i++) {
      for (const w of full[queue[i]]) {
        if (seen.has(w)) continue
        seen.add(w)
        if (w <= t) near.push(w)
        else queue.push(w)
      }
    }
    adj.push(near)
  }

  function closest(inA: boolean[]): number[] | null {
    const closed = inA.slice()
    for (let v = 0; v <= t; v++) {
      if (inA[v]) for (const w of adj[v]) closed[w] = true
    }
    if (closed[t]) return null
    const inT = new Array<boolean>(t + 1).fill(false)
    inT[t] = true
    const queue = [t]
    const border = new Set<number>()
    for (let i = 0; i < queue.length; i++) {
      for (const w of adj[queue[i]]) {
        if (inT[w]) continue
        if (closed[w]) border.add(w)
        else {
          inT[w] = true
          queue.push(w)
        }
      }
    }
    return [...border].sort((a, b) => a - b)
  }

  let going = true
  function visit(inA: boolean[], mustHave: Set<number>): void {
    const sep = closest(inA)
    if (sep === null) return
    const members = new Set(sep)
    for (const f of mustHave) if (!members.has(f)) return
    going = emit(sep.map((v) => kept[v]))
    const taken = new Set(mustHave)
    for (const v of sep) {
      if (!going) return
      if (taken.has(v)) continue
      const next = inA.slice()
      next[v] = true
      visit(next, new Set(taken))
      taken.add(v)
    }
  }

  const start = new Array<boolean>(t + 1).fill(false)
  start[s] = true
  visit(start, new Set())
}

function bySizeThenOrder(graph: Graph): (a: NodeSet, b: NodeSet) => number {
  const order = new Map(graph.nodes.map((n, i) => [n.id, i]))
  return (a, b) => {
    if (a.length !== b.length) return a.length - b.length
    for (let i = 0; i < a.length; i++) {
      const d = (order.get(a[i]) ?? 0) - (order.get(b[i]) ?? 0)
      if (d !== 0) return d
    }
    return 0
  }
}

export function minimalAdjustmentSets(
  graph: Graph,
  roles: Roles,
): { sets: NodeSet[]; truncated: boolean } {
  const { x, y, s } = roles
  if (!selectionOk(graph, x, y, s)) return { sets: [], truncated: false }
  const out = new Set([...forbidden(graph, x, y), ...y, ...s])
  const r = roles.observed.filter((v) => !out.has(v))
  const pbd = properBackdoorGraph(graph, x, y)
  const sets: NodeSet[] = []
  let truncated = false
  listMinSeps(pbd, x, y, s, r, (set) => {
    if (sets.length === MAX_SETS) {
      truncated = true
      return false
    }
    sets.push(set)
    return true
  })
  sets.sort(bySizeThenOrder(graph))
  return { sets, truncated }
}

export function adjustment(graph: Graph, roles: Roles): AdjustmentResult {
  const { x, y, s, z } = roles
  const forb = forbidden(graph, x, y)
  const { sets, truncated } = minimalAdjustmentSets(graph, roles)
  return {
    sets,
    truncated,
    zSufficient: isAdjustmentSet(graph, x, y, z, s),
    zForbidden: z.filter((v) => forb.has(v)),
    selectionBias: !selectionOk(graph, x, y, s),
  }
}
