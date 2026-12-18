import { create } from 'zustand'

export type LessonEventKind =
  | 'code-opened'
  | 'code-copied'
  | 'code-downloaded'
  | 'export-copied'
  | 'export-downloaded'
  | 'link-copied'
  | 'undo'
  | 'edge-refused'

export interface LessonEvent {
  kind: LessonEventKind
  format?: string
}

export interface LessonEventsState {
  recording: boolean
  events: LessonEvent[]
}

export const useLessonEvents = create<LessonEventsState>()(() => ({
  recording: false,
  events: [],
}))

export function lessonEvent(event: LessonEvent): void {
  const { recording, events } = useLessonEvents.getState()
  if (!recording) return
  useLessonEvents.setState({ events: [...events, event] })
}

export function startRecording(): void {
  useLessonEvents.setState({ recording: true, events: [] })
}

export function clearEvents(): void {
  useLessonEvents.setState({ events: [] })
}

export function stopRecording(): void {
  useLessonEvents.setState({ recording: false, events: [] })
}
