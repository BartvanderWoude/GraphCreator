import { useEffect, useRef } from 'react'
import { useReactFlow, type Viewport } from '@xyflow/react'
import { CircleCheck, Lightbulb, X } from 'lucide-react'
import { cn } from 'cn'
import { ResizeHandle } from '@/components/ResizeHandle'
import { Button } from '@/components/ui/button'
import { LESSON_PANEL_MIN_PX } from '@/lib/panelSize'
import { findLesson } from '@/lessons'
import { stepDone } from '@/lessons/helpers'
import { useGraphStore } from '@/store/graphStore'
import { useLessonEvents } from '@/store/lessonEvents'
import { lessonContext, useLessonStore } from '@/store/lessonStore'
import { useUiStore } from '@/store/uiStore'

function isMac(): boolean {
  try {
    return /Mac|iPhone|iPad/.test(navigator.userAgent)
  } catch {
    return false
  }
}

function forPlatform(text: string): string {
  return isMac() ? text.replaceAll('Ctrl', '⌘') : text
}

function fitDuration(): number {
  try {
    return window.matchMedia('(prefers-reduced-motion: reduce)').matches
      ? 0
      : 300
  } catch {
    return 300
  }
}

function useLessonViewport(lessonId: string | undefined) {
  const flow = useReactFlow()
  const saved = useRef<Viewport | null>(null)
  useEffect(() => {
    if (lessonId === undefined) {
      const view = saved.current
      saved.current = null
      if (view) {
        requestAnimationFrame(
          () => void flow.setViewport(view, { duration: fitDuration() }),
        )
      }
      return
    }
    saved.current ??= flow.getViewport()
    if (useGraphStore.getState().graph.nodes.length === 0) return
    requestAnimationFrame(() =>
      requestAnimationFrame(
        () => void flow.fitView({ maxZoom: 1, duration: fitDuration() }),
      ),
    )
  }, [lessonId, flow])
}

export function LessonPanel() {
  const active = useLessonStore((s) => s.active)
  const next = useLessonStore((s) => s.next)
  const back = useLessonStore((s) => s.back)
  const exit = useLessonStore((s) => s.exit)
  const wrongPicks = useLessonStore((s) => s.wrongPicks)
  const revealAnswer = useLessonStore((s) => s.revealAnswer)
  useGraphStore((s) => s.graph)
  useGraphStore((s) => s.selection)
  useUiStore((s) => s.sidePanelTab)
  useUiStore((s) => s.analysisOn)
  const width = useUiStore((s) => s.lessonPanelWidth)
  const setWidth = useUiStore((s) => s.setLessonPanelWidth)
  useLessonEvents((s) => s.events)
  useLessonViewport(active?.lessonId)

  const lesson = active ? findLesson(active.lessonId) : undefined
  const step = active ? lesson?.steps[active.step] : undefined
  if (!active || !lesson || !step) return null

  const index = active.step
  const count = lesson.steps.length
  const last = index === count - 1
  const done = stepDone(step, lessonContext())
  const { pick } = step
  const lastWrong = wrongPicks.at(-1)
  const feedback = !pick
    ? undefined
    : done
      ? pick.reveal
      : lastWrong !== undefined
        ? (pick.hints[lastWrong] ?? 'Not quite. Try again.')
        : undefined
  const canReveal = pick !== undefined && !done && wrongPicks.length >= 2

  return (
    <div className="relative" style={{ width, minWidth: LESSON_PANEL_MIN_PX }}>
      <aside
        aria-label="Lesson"
        className="flex h-full flex-col gap-4 overflow-y-auto border-r bg-background p-5 text-sm"
      >
        <div className="flex items-center justify-between gap-2">
          <p className="gc-label text-accent-foreground">
            LESSON · STEP {index + 1} OF {count}
          </p>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Close lesson"
            onClick={exit}
          >
            <X strokeWidth={1.75} aria-hidden />
          </Button>
        </div>

        <div
          key={`${lesson.id}:${index}`}
          className="flex animate-in flex-col gap-4 duration-240 ease-out fade-in-0"
        >
          <div className="flex flex-col gap-2">
            <h2 className="gc-title">{step.title}</h2>
            {step.body && (
              <p className="leading-normal">{forPlatform(step.body)}</p>
            )}
          </div>

          {step.keyIdea && (
            <div className="flex flex-col gap-2 rounded-lg border p-3 leading-normal">
              <div className="flex items-center gap-2">
                <Lightbulb
                  className="size-4 shrink-0 text-primary"
                  strokeWidth={1.75}
                  aria-hidden
                />
                <p className="gc-label text-accent-foreground">Key idea</p>
              </div>
              <p>{step.keyIdea}</p>
            </div>
          )}

          {step.task && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg bg-accent px-3 py-2.5 leading-normal text-accent-foreground"
            >
              <CircleCheck
                className={cn(
                  'mt-0.5 size-4 shrink-0 transition-opacity duration-120',
                  !done && 'opacity-50',
                )}
                strokeWidth={1.75}
                aria-hidden
              />
              <span>
                {done ? 'Done.' : `Try it: ${forPlatform(step.task)}`}
              </span>
            </div>
          )}

          {pick && (
            <div className="flex flex-col items-start gap-1 has-[[role=status]:empty]:-mt-4">
              <p role="status" className="leading-normal">
                {feedback}
              </p>
              {canReveal && (
                <Button
                  variant="link"
                  className="h-auto px-0 py-0.5"
                  onClick={revealAnswer}
                >
                  Show answer
                </Button>
              )}
            </div>
          )}
        </div>

        <div className="flex gap-1" aria-hidden>
          {lesson.steps.map((_, i) => (
            <div
              key={i}
              className={cn(
                'h-0.5 flex-1 transition-colors duration-240',
                i <= index ? 'bg-primary' : 'bg-border',
              )}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2">
          <Button variant="ghost" onClick={back} disabled={index === 0}>
            Back
          </Button>
          <Button onClick={next} disabled={!done}>
            {last ? 'Finish' : 'Next'}
          </Button>
        </div>
      </aside>
      <ResizeHandle
        label="Resize lesson panel"
        edge="right"
        value={width}
        min={LESSON_PANEL_MIN_PX}
        onResize={(px) => setWidth(px)}
      />
    </div>
  )
}
