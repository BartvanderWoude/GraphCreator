import { useMemo } from 'react'
import { analyze, rolesOf, type Analysis } from '@/model/analysis'
import { classifyPaths } from '@/model/analysis/paths'
import type { PathsResult } from '@/model/analysis/types'
import type { Graph } from '@/model/graph'
import { useGraphStore } from '@/store/graphStore'

function structureKey(graph: Graph): string {
  return JSON.stringify([
    graph.nodes.map((n) => [n.id, n.role, n.name]),
    graph.edges.map((e) => [e.id, e.source, e.target]),
  ])
}

function keepLastByStructure<T>(
  compute: (graph: Graph) => T,
): (graph: Graph) => T {
  let last: { key: string; value: T } | null = null
  return (graph) => {
    const key = structureKey(graph)
    if (last?.key !== key) last = { key, value: compute(graph) }
    return last.value
  }
}

const analysisOf = keepLastByStructure(analyze)

const pathsOf = keepLastByStructure((graph): PathsResult | null => {
  const roles = rolesOf(graph)
  if (roles.x.length === 0 || roles.y.length === 0) return null
  return classifyPaths(graph, roles)
})

export function useAnalysis(): Analysis {
  const graph = useGraphStore((s) => s.graph)
  return useMemo(() => analysisOf(graph), [graph])
}

export function usePaths(on: boolean): PathsResult | null {
  const graph = useGraphStore((s) => s.graph)
  return useMemo(() => (on ? pathsOf(graph) : null), [graph, on])
}
