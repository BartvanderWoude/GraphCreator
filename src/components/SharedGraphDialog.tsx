import { useEffect } from 'react'
import { useReactFlow } from '@xyflow/react'
import { toast } from 'sonner'
import { create } from 'zustand'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Graph } from '@/model/graph'
import type { Issue, Result } from '@/model/result'
import { toYaml } from '@/model/yaml'
import { useGraphStore } from '@/store/graphStore'

function fitDuration(): number {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : 300
  } catch {
    return 300
  }
}

interface SharedGraphState {
  pending: { graph: Graph; warnings: Issue[] } | null
  fitRequests: number
}

const useSharedGraphStore = create<SharedGraphState>()(() => ({
  pending: null,
  fitRequests: 0,
}))

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function openShared(graph: Graph, warnings: Issue[]): void {
  useGraphStore.getState().replaceGraph(graph)
  useSharedGraphStore.setState((s) => ({
    pending: null,
    fitRequests: s.fitRequests + 1,
  }))
  toast(
    warnings.length === 0
      ? 'Opened the shared graph.'
      : `Opened the shared graph with ${plural(warnings.length, 'warning')}.`,
  )
}

// oxlint-disable-next-line react/only-export-components -- the spec places it beside the dialog (phase 23).
export function offerSharedGraph(result: Result<Graph>): void {
  if (!result.ok) {
    toast.error('Could not open the shared graph.', {
      description: result.errors[0]?.message,
    })
    return
  }
  const current = useGraphStore.getState().graph
  if (current.nodes.length === 0 || toYaml(current) === toYaml(result.value)) {
    openShared(result.value, result.warnings)
  } else {
    useSharedGraphStore.setState({
      pending: { graph: result.value, warnings: result.warnings },
    })
  }
}

/** Needs a surrounding provider: https://reactflow.dev/api-reference/react-flow-provider */
export function SharedGraphDialog() {
  const pending = useSharedGraphStore((s) => s.pending)
  const fitRequests = useSharedGraphStore((s) => s.fitRequests)
  const flow = useReactFlow()

  useEffect(() => {
    if (fitRequests === 0) return
    const frame = requestAnimationFrame(
      () => void flow.fitView({ duration: fitDuration() }),
    )
    return () => cancelAnimationFrame(frame)
  }, [fitRequests, flow])

  const keep = () => useSharedGraphStore.setState({ pending: null })

  return (
    <Dialog
      open={pending !== null}
      onOpenChange={(open) => {
        if (!open) keep()
      }}
    >
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Open the shared graph?</DialogTitle>
          <DialogDescription>
            This replaces the graph saved in this browser. Save it first if you
            want to keep it.
          </DialogDescription>
        </DialogHeader>
        <DialogFooter>
          <Button variant="outline" onClick={keep}>
            Keep my graph
          </Button>
          <Button
            onClick={() => {
              if (pending) openShared(pending.graph, pending.warnings)
            }}
          >
            Open shared graph
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
