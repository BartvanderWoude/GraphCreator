import { useEffect, useMemo } from 'react'
import { useReactFlow, useStoreApi } from '@xyflow/react'
import { NODE_DIAMETER_PX } from '@/model/nodeSize'
import { useGraphStore } from '@/store/graphStore'
import { useUiStore } from '@/store/uiStore'

const FIT_DURATION = 300

function fitDuration(): number {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : FIT_DURATION
  } catch {
    return FIT_DURATION
  }
}

export interface CanvasActions {
  fitView(): void
  zoomIn(): void
  zoomOut(): void
  autoLayout(): void
  addNodeAtCentre(): void
  deleteSelected(): void
}

let registered: CanvasActions | null = null

/** Needs a surrounding provider: https://reactflow.dev/api-reference/react-flow-provider */
export function useCanvasActions(): CanvasActions {
  const flow = useReactFlow()
  const flowStore = useStoreApi()

  const actions = useMemo<CanvasActions>(() => {
    function fitView() {
      requestAnimationFrame(
        () => void flow.fitView({ duration: fitDuration() }),
      )
    }
    return {
      fitView,
      zoomIn: () => void flow.zoomIn(),
      zoomOut: () => void flow.zoomOut(),
      autoLayout() {
        if (useGraphStore.getState().graph.locked) return
        useGraphStore.getState().layout()
        fitView()
      },
      addNodeAtCentre() {
        if (useGraphStore.getState().graph.locked) return
        const rect = flowStore.getState().domNode?.getBoundingClientRect()
        const centre = rect
          ? { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 }
          : { x: window.innerWidth / 2, y: window.innerHeight / 2 }
        const pos = flow.screenToFlowPosition(centre)
        const { addNodeAt } = useGraphStore.getState()
        const half = NODE_DIAMETER_PX / 2
        addNodeAt({ x: Math.round(pos.x - half), y: Math.round(pos.y - half) })
      },
      deleteSelected() {
        if (useGraphStore.getState().graph.locked) return
        const selectedIds = (items: { id: string; selected?: boolean }[]) =>
          items.filter((item) => item.selected).map((item) => item.id)
        const nodeIds = selectedIds(flow.getNodes())
        const edgeIds = selectedIds(flow.getEdges())
        if (nodeIds.length + edgeIds.length === 0) return
        useGraphStore.getState().removeSelection(nodeIds, edgeIds)
      },
    }
  }, [flow, flowStore])

  useEffect(() => {
    registered = actions
    return () => {
      if (registered === actions) registered = null
    }
  }, [actions])

  return actions
}

const KEY_OWNERS =
  'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="listbox"], [role="menu"]'

function ownsKeys(target: EventTarget | null): boolean {
  if (!(target instanceof Element)) return false
  if (target instanceof HTMLElement && target.isContentEditable) return true
  return target.closest(KEY_OWNERS) !== null
}

function onCanvas(target: EventTarget | null): boolean {
  if (target === document.body) return true
  return target instanceof Element && target.closest('.react-flow') !== null
}

function historyKey(e: KeyboardEvent): 'undo' | 'redo' | null {
  if (e.altKey || !(e.ctrlKey || e.metaKey)) return null
  const key = e.key.toLowerCase()
  if (key === 'z') return e.shiftKey ? 'redo' : 'undo'
  if (key === 'y' && e.ctrlKey && !e.metaKey && !e.shiftKey) return 'redo'
  return null
}

export function useToolShortcuts(): void {
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.isComposing) return
      if (ownsKeys(e.target)) return
      if (document.querySelector('[role="dialog"]')) return

      const history = historyKey(e)
      if (history) {
        e.preventDefault()
        useGraphStore.getState()[history]()
        return
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return

      const { setTool } = useUiStore.getState()
      const view = registered
      const locked = useGraphStore.getState().graph.locked === true
      switch (e.key) {
        case 'v':
        case 'V':
          setTool('select')
          break
        case 'n':
        case 'N':
          if (locked) return
          setTool('add')
          break
        case 'c':
        case 'C':
          if (locked) return
          setTool('connect')
          break
        case 'Escape':
          setTool('select')
          break
        case 'l':
        case 'L':
          if (locked || !view) return
          view.autoLayout()
          break
        case 'f':
        case 'F':
          if (!view) return
          view.fitView()
          break
        case '+':
        case '=':
          if (!view) return
          view.zoomIn()
          break
        case '-':
        case '−':
          if (!view) return
          view.zoomOut()
          break
        case 'Delete':
        case 'Backspace':
          if (locked || !view || !onCanvas(e.target)) return
          view.deleteSelected()
          break
        default:
          return
      }
      e.preventDefault()
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])
}
