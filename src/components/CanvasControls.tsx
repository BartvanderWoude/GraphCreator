import { Minus, Plus, Redo2, Undo2, type LucideIcon } from 'lucide-react'
import { useCanvasActions } from '@/components/useToolShortcuts'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { useGraphStore } from '@/store/graphStore'

function modKey(): string {
  try {
    return /Mac|iPhone|iPad/.test(navigator.userAgent) ? '⌘' : 'Ctrl'
  } catch {
    return 'Ctrl'
  }
}

function Control({
  label,
  shortcut,
  keyLabel,
  icon: Icon,
  disabled,
  onClick,
}: {
  label: string
  shortcut: string
  keyLabel: string
  icon: LucideIcon
  disabled?: boolean
  onClick: () => void
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-keyshortcuts={shortcut}
          disabled={disabled}
          onClick={onClick}
          className="flex size-8 items-center justify-center text-foreground transition-colors duration-120 outline-none hover:bg-secondary focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-40"
        >
          <Icon className="size-4" strokeWidth={1.75} aria-hidden="true" />
        </button>
      </TooltipTrigger>
      <TooltipContent side="top" sideOffset={8}>
        <span>{label}</span>
        <kbd
          data-slot="kbd"
          className="ml-2 rounded-sm bg-background/15 px-1.5 font-mono text-[11px] leading-5"
        >
          {keyLabel}
        </kbd>
      </TooltipContent>
    </Tooltip>
  )
}

/** Needs a surrounding provider: https://reactflow.dev/api-reference/react-flow-provider */
export function CanvasControls() {
  const view = useCanvasActions()
  const canUndo = useGraphStore((s) => s.past.length > 0)
  const canRedo = useGraphStore((s) => s.future.length > 0)
  const undo = useGraphStore((s) => s.undo)
  const redo = useGraphStore((s) => s.redo)
  const mod = modKey()
  return (
    <TooltipProvider delayDuration={300}>
      <div
        role="toolbar"
        aria-label="Canvas controls"
        className="absolute bottom-3 left-3 z-10 flex items-center rounded-sm border border-border bg-background"
      >
        <Control
          label="Undo"
          shortcut="Control+Z Meta+Z"
          keyLabel={`${mod}+Z`}
          icon={Undo2}
          disabled={!canUndo}
          onClick={undo}
        />
        <Control
          label="Redo"
          shortcut="Control+Shift+Z Meta+Shift+Z Control+Y"
          keyLabel={`${mod}+Shift+Z`}
          icon={Redo2}
          disabled={!canRedo}
          onClick={redo}
        />
        <div aria-hidden="true" className="h-4 w-px bg-border" />
        <Control
          label="Zoom out"
          shortcut="-"
          keyLabel="−"
          icon={Minus}
          onClick={view.zoomOut}
        />
        <Control
          label="Zoom in"
          shortcut="+"
          keyLabel="+"
          icon={Plus}
          onClick={view.zoomIn}
        />
      </div>
    </TooltipProvider>
  )
}
