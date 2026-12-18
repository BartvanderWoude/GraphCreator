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
  /** True while a lesson runs. */
  recording: boolean
  /** Events recorded since the current step began, oldest first. */
  events: LessonEvent[]
}

export const useLessonEvents = create<LessonEventsState>()(() => ({
  recording: false,
  events: [],
}))

/** Appends `event` while recording; a no-op otherwise. */
export function lessonEvent(event: LessonEvent): void {
  const { recording, events } = useLessonEvents.getState()
  if (!recording) return
  useLessonEvents.setState({ events: [...events, event] })
}

/** `recording = true`, `events = []`. */
export function startRecording(): void {
  useLessonEvents.setState({ recording: true, events: [] })
}

/** `events = []`; recording goes on. */
export function clearEvents(): void {
  useLessonEvents.setState({ events: [] })
}

/** `recording = false`, `events = []`. */
export function stopRecording(): void {
  useLessonEvents.setState({ recording: false, events: [] })
}
