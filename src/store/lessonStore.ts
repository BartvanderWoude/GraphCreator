import { create } from 'zustand'
import { findLesson, type Lesson, type LessonContext } from '@/lessons'
import { stepDone } from '@/lessons/helpers'
import { readLessonsDone, writeLessonsDone } from '@/lib/lessonProgress'
import { safeLocalStorage } from '@/lib/welcome'
import type { Graph } from '@/model/graph'
import { useGraphStore } from './graphStore'
import {
  clearEvents,
  startRecording,
  stopRecording,
  useLessonEvents,
} from './lessonEvents'
import { useUiStore } from './uiStore'

export interface LessonState {
  active: { lessonId: string; step: number } | null
  wrongPicks: string[]
  revealed: boolean
  done: ReadonlySet<string>
  start(lessonId: string): void
  next(): void
  back(): void
  exit(): void
  revealAnswer(): void
}

let setAside: Graph | null = null

let unwatchPicks: (() => void) | null = null

function lessonOf(lessonId: string): Lesson {
  const lesson = findLesson(lessonId)
  if (!lesson) throw new Error(`Unknown lesson "${lessonId}".`)
  return lesson
}

function currentStep() {
  const { active } = useLessonStore.getState()
  return active ? findLesson(active.lessonId)?.steps[active.step] : undefined
}

function watchPicks(): () => void {
  return useGraphStore.subscribe((state, prev) => {
    const { selection } = state
    if (selection?.kind !== 'node') return
    if (prev.selection?.kind === 'node' && prev.selection.id === selection.id) {
      return
    }
    const step = currentStep()
    if (!step?.pick) return
    const before = {
      ...lessonContext(),
      graph: prev.graph,
      selection: prev.selection,
    }
    if (stepDone(step, before)) return
    const name = state.graph.nodes.find((n) => n.id === selection.id)?.name
    if (name === undefined || step.pick.answers.includes(name)) return
    useLessonStore.setState((s) => ({ wrongPicks: [...s.wrongPicks, name] }))
  })
}

function clearSelectionAroundPicks(lessonId: string, from: number, to: number) {
  const steps = lessonOf(lessonId).steps
  if (steps[from]?.pick || steps[to]?.pick)
    useGraphStore.getState().select(null)
}

export const useLessonStore = create<LessonState>()((set, get) => ({
  active: null,
  wrongPicks: [],
  revealed: false,
  done: readLessonsDone(safeLocalStorage()),

  start(lessonId) {
    const lesson = lessonOf(lessonId)
    if (get().active) get().exit()
    set({ active: { lessonId, step: 0 }, wrongPicks: [], revealed: false })
    startRecording()
    setAside = useGraphStore.getState().graph
    useGraphStore.getState().replaceGraph(lesson.sample())
    unwatchPicks = watchPicks()
  },

  next() {
    const { active } = get()
    if (!active || !isStepDone()) return
    const last = lessonOf(active.lessonId).steps.length - 1
    if (active.step >= last) {
      const done = new Set(get().done).add(active.lessonId)
      writeLessonsDone(safeLocalStorage(), done)
      set({ done })
      get().exit()
      return
    }
    set({
      active: { ...active, step: active.step + 1 },
      wrongPicks: [],
      revealed: false,
    })
    clearSelectionAroundPicks(active.lessonId, active.step, active.step + 1)
    clearEvents()
  },

  back() {
    const { active } = get()
    if (!active || active.step === 0) return
    set({
      active: { ...active, step: active.step - 1 },
      wrongPicks: [],
      revealed: false,
    })
    clearSelectionAroundPicks(active.lessonId, active.step, active.step - 1)
    clearEvents()
  },

  exit() {
    if (!get().active) return
    unwatchPicks?.()
    unwatchPicks = null
    if (setAside) useGraphStore.getState().replaceGraph(setAside)
    setAside = null
    stopRecording()
    set({ active: null, wrongPicks: [], revealed: false })
  },

  revealAnswer() {
    const answer = currentStep()?.pick?.answers[0]
    if (answer === undefined) return
    const graph = useGraphStore.getState().graph
    const node = graph.nodes.find((n) => n.name === answer)
    if (node) useGraphStore.getState().select({ kind: 'node', id: node.id })
    set({ revealed: true })
  },
}))

export function lessonContext(): LessonContext {
  const { graph, selection } = useGraphStore.getState()
  const { sidePanelTab, analysisOn } = useUiStore.getState()
  return {
    graph,
    selection,
    sidePanelTab,
    analysisOn,
    events: useLessonEvents.getState().events,
  }
}

export function isStepDone(): boolean {
  const step = currentStep()
  return step ? stepDone(step, lessonContext()) : true
}
