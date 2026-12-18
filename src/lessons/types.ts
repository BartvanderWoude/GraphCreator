import type { Graph } from '@/model/graph'
import type { GraphState } from '@/store/graphStore'
import type { LessonEvent } from '@/store/lessonEvents'
import type { AnalysisKey, SidePanelTab } from '@/store/uiStore'

export type LessonTrack = 'app' | 'causal'

export interface LessonPointer {
  node: string
  label: string
}

export interface LessonPick {
  answers: string[]
  hints: Record<string, string>
  reveal: string
}

export interface LessonContext {
  graph: Graph
  selection: GraphState['selection']
  sidePanelTab: SidePanelTab
  analysisOn: Record<AnalysisKey, boolean>
  events: readonly LessonEvent[]
}

export interface LessonStep {
  title: string
  body?: string
  keyIdea?: string
  task?: string
  pointer?: LessonPointer[]
  pick?: LessonPick
  check?(ctx: LessonContext): boolean
}

export interface Lesson {
  id: string
  title: string
  summary: string
  track: LessonTrack
  sample(): Graph
  steps: LessonStep[]
}
