import { cn } from 'cn'
import { useUiStore, type AutosaveStatus } from '@/store/uiStore'

const LOOKS: Record<AutosaveStatus, { text: string; dot: string }> = {
  on: { text: 'Saved in this browser', dot: 'bg-primary' },
  blocked: {
    text: 'Not saved: browser storage is blocked',
    dot: 'bg-warning-fg',
  },
  paused: { text: 'Practice graph: not saved', dot: 'bg-muted-foreground' },
}

export function SavedIndicator() {
  const status = useUiStore((s) => s.autosave)
  const { text, dot } = LOOKS[status]
  return (
    <div
      role="status"
      className="pointer-events-none absolute right-3 bottom-3 z-10 inline-flex h-8 items-center gap-2 rounded-sm border border-border bg-background px-2.5 gc-label leading-none text-muted-foreground"
    >
      <span
        aria-hidden="true"
        className={cn('size-1.5 shrink-0 rounded-full', dot)}
      />
      {text}
    </div>
  )
}
