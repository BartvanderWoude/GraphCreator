import { useMemo } from 'react'
import { analyze, type Analysis } from '@/model/analysis'
import { useGraphStore } from '@/store/graphStore'

export function useAnalysis(): Analysis {
  const graph = useGraphStore((s) => s.graph)
  return useMemo(() => analyze(graph), [graph])
}
