import { Fragment, useMemo, useRef, useState, type ReactElement } from 'react'
import {
  BookOpen,
  ChevronDown,
  CircleHelp,
  Download,
  FilePlus,
  FolderOpen,
  ImageDown,
  Link,
  Moon,
  Sparkles,
  Sun,
  TriangleAlert,
} from 'lucide-react'
import { toast } from 'sonner'
import { CodeDialog } from '@/components/CodeDialog'
import { ExportDialog } from '@/components/ExportDialog'
import { IssuesDialog } from '@/components/IssuesDialog'
import { OpenDialog } from '@/components/OpenDialog'
import { useCanvasActions } from '@/components/useToolShortcuts'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { Input } from '@/components/ui/input'
import { GRAPH_LOCK } from '@/lib/copy'
import { copyShareLink } from '@/lib/shareLink'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import {
  EXPORT_FILES,
  EXPORT_FORMATS,
  type ExportFormat,
} from '@/model/fileFormat'
import { emptyGraph, type Graph } from '@/model/graph'
import type { Issue } from '@/model/result'
import { validateGraph } from '@/model/validate'
import { useGraphStore } from '@/store/graphStore'
import { lessonEvent } from '@/store/lessonEvents'
import { useLessonStore } from '@/store/lessonStore'
import { useThemeStore } from '@/store/themeStore'
import { useUiStore } from '@/store/uiStore'

type IssuesView =
  { kind: 'warnings' } | { kind: 'fixed'; title: string; issues: Issue[] }

const LESSON_LOCK = 'Not available during a lesson.'

const ICON = { className: 'size-4', strokeWidth: 1.75, 'aria-hidden': true }

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

function Logo() {
  return (
    <svg
      role="img"
      aria-label="GraphCreator"
      viewBox="0 0 36 20"
      className="h-5 w-9 shrink-0 text-primary"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
    >
      <circle cx="6" cy="10" r="5" />
      <circle cx="30" cy="10" r="5" />
      <path d="M11 10h11" strokeLinecap="round" />
      <path
        d="M21 6.5 25 10l-4 3.5z"
        fill="currentColor"
        strokeLinejoin="round"
      />
    </svg>
  )
}

function LessonLock({
  locked,
  focusable = true,
  children,
}: {
  locked: boolean
  focusable?: boolean
  children: ReactElement
}) {
  if (!locked) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={focusable ? 0 : undefined}
          className="block rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring"
        >
          {children}
        </span>
      </TooltipTrigger>
      <TooltipContent side={focusable ? 'bottom' : 'right'} sideOffset={6}>
        {LESSON_LOCK}
      </TooltipContent>
    </Tooltip>
  )
}

async function share(graph: Graph): Promise<void> {
  if (await copyShareLink(graph)) lessonEvent({ kind: 'link-copied' })
}

function HelpMenu() {
  const openWelcome = useUiStore((s) => s.openWelcome)
  const openLessons = useUiStore((s) => s.openLessons)
  return (
    <DropdownMenu modal={false}>
      <DropdownMenuTrigger asChild>
        <Button
          variant="ghost"
          className="rounded-md bg-accent text-accent-foreground hover:bg-[color-mix(in_oklch,var(--accent),var(--foreground)_6%)] hover:text-accent-foreground aria-expanded:bg-[color-mix(in_oklch,var(--accent),var(--foreground)_6%)] aria-expanded:text-accent-foreground dark:hover:bg-[color-mix(in_oklch,var(--accent),var(--foreground)_10%)] dark:aria-expanded:bg-[color-mix(in_oklch,var(--accent),var(--foreground)_10%)]"
        >
          <CircleHelp {...ICON} />
          Help
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto">
        <DropdownMenuItem onSelect={openWelcome}>
          <Sparkles {...ICON} />
          Welcome
        </DropdownMenuItem>
        <DropdownMenuItem onSelect={openLessons}>
          <BookOpen {...ICON} />
          Lessons…
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}

function ThemeToggle() {
  const isDark = useThemeStore((s) => s.theme === 'dark')
  const setTheme = useThemeStore((s) => s.setTheme)
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <Button
          variant="ghost"
          size="icon"
          className="rounded-md"
          aria-label="Dark mode"
          aria-pressed={isDark}
          onClick={() => setTheme(isDark ? 'light' : 'dark')}
        >
          {isDark ? <Sun {...ICON} /> : <Moon {...ICON} />}
        </Button>
      </TooltipTrigger>
      <TooltipContent side="bottom" sideOffset={6}>
        Dark mode
      </TooltipContent>
    </Tooltip>
  )
}

/** Needs a surrounding provider: https://reactflow.dev/api-reference/react-flow-provider */
export function TopBar() {
  const graph = useGraphStore((s) => s.graph)
  const replaceGraph = useGraphStore((s) => s.replaceGraph)
  const setGraphName = useGraphStore((s) => s.setGraphName)
  const locked = useGraphStore((s) => s.graph.locked === true)
  const inLesson = useLessonStore((s) => s.active !== null)
  const view = useCanvasActions()

  const warnings = useMemo(() => validateGraph(graph).warnings, [graph])

  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const cancelNameEdit = useRef(false)

  const [issuesView, setIssuesView] = useState<IssuesView | null>(null)
  const [confirm, setConfirm] = useState<{
    title: string
    action: string
    onConfirm: () => void
  } | null>(null)
  const [openOpen, setOpenOpen] = useState(false)
  const [openKey, setOpenKey] = useState(0)
  const [codeOpen, setCodeOpen] = useState(false)
  const [codeFormat, setCodeFormat] = useState<ExportFormat>('yaml')
  const [exportOpen, setExportOpen] = useState(false)

  function confirmReplace(
    title: string,
    actionLabel: string,
    action: () => void,
  ) {
    if (useGraphStore.getState().graph.nodes.length === 0) action()
    else setConfirm({ title, action: actionLabel, onConfirm: action })
  }

  function toastWarnings(verb: string, list: Issue[]) {
    if (list.length === 0) return
    toast(`${verb} with ${plural(list.length, 'warning')}`, {
      action: {
        label: 'Show',
        onClick: () =>
          setIssuesView({ kind: 'fixed', title: 'Warnings', issues: list }),
      },
    })
  }

  function commitName() {
    if (nameDraft !== null && !cancelNameEdit.current) setGraphName(nameDraft)
    cancelNameEdit.current = false
    setNameDraft(null)
  }

  function newGraph() {
    confirmReplace('Start a new graph?', 'New graph', () =>
      replaceGraph(emptyGraph()),
    )
  }

  function openCode(format: ExportFormat) {
    setCodeFormat(format)
    setCodeOpen(true)
  }

  function openGraph(opened: Graph, openWarnings: Issue[]) {
    confirmReplace('Open this graph?', 'Open', () => {
      replaceGraph(opened)
      setOpenOpen(false)
      setOpenKey((k) => k + 1)
      view.fitView()
      toastWarnings('Opened', openWarnings)
    })
  }

  return (
    <TooltipProvider delayDuration={300}>
      <header
        role="toolbar"
        aria-label="Toolbar"
        className="flex h-12 shrink-0 items-center gap-1 border-b bg-background px-3"
      >
        <Logo />
        <Input
          aria-label="Graph name"
          placeholder="Untitled graph"
          className="ml-2 w-56 rounded-md"
          readOnly={locked}
          title={locked ? GRAPH_LOCK.reason : undefined}
          value={nameDraft ?? graph.name ?? ''}
          onFocus={() => setNameDraft(graph.name ?? '')}
          onChange={(e) => setNameDraft(e.target.value)}
          onBlur={commitName}
          onKeyDown={(e) => {
            if (e.key === 'Enter') e.currentTarget.blur()
            if (e.key === 'Escape') {
              cancelNameEdit.current = true
              e.currentTarget.blur()
            }
          }}
        />
        <div
          role="separator"
          aria-orientation="vertical"
          className="mx-2 h-6 w-px bg-border"
        />
        <LessonLock locked={inLesson}>
          <Button
            variant="ghost"
            className="rounded-md"
            disabled={inLesson}
            onClick={newGraph}
          >
            <FilePlus {...ICON} />
            New
          </Button>
        </LessonLock>
        <LessonLock locked={inLesson}>
          <Button
            variant="ghost"
            className="rounded-md"
            disabled={inLesson}
            onClick={() => setOpenOpen(true)}
          >
            <FolderOpen {...ICON} />
            Open…
          </Button>
        </LessonLock>
        <div className="flex items-center">
          <Button
            variant="ghost"
            className="rounded-md rounded-r-none pr-2"
            onClick={() => openCode('yaml')}
          >
            <Download {...ICON} />
            Save
          </Button>
          <div
            role="separator"
            aria-orientation="vertical"
            className="h-4 w-px bg-border"
          />
          <DropdownMenu modal={false}>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="icon"
                className="w-6 rounded-md rounded-l-none"
                aria-label="Save as…"
              >
                <ChevronDown {...ICON} />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start">
              {EXPORT_FORMATS.map((format) => (
                <Fragment key={format}>
                  <DropdownMenuItem onSelect={() => openCode(format)}>
                    {EXPORT_FILES[format].label}…
                  </DropdownMenuItem>
                  {format === 'dagitty' && <DropdownMenuSeparator />}
                </Fragment>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
        <Button
          variant="ghost"
          className="rounded-md"
          onClick={() => setExportOpen(true)}
        >
          <ImageDown {...ICON} />
          Export…
        </Button>
        <Button
          variant="ghost"
          className="rounded-md"
          onClick={() => void share(useGraphStore.getState().graph)}
        >
          <Link {...ICON} />
          Share
        </Button>

        <div className="ml-auto flex items-center gap-2">
          {warnings.length > 0 && (
            <button
              type="button"
              onClick={() => setIssuesView({ kind: 'warnings' })}
              className="inline-flex h-7 items-center gap-1.5 rounded-sm border border-warning-border bg-warning-bg px-2 text-[13px] font-medium text-warning-fg transition-[filter] duration-120 outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <TriangleAlert {...ICON} />
              {plural(warnings.length, 'warning')}
            </button>
          )}
          <HelpMenu />
          <ThemeToggle />
        </div>

        <IssuesDialog
          open={issuesView !== null}
          onOpenChange={(open) => {
            if (!open) setIssuesView(null)
          }}
          title={issuesView?.kind === 'fixed' ? issuesView.title : 'Warnings'}
          issues={issuesView?.kind === 'fixed' ? issuesView.issues : warnings}
        />
        <OpenDialog
          key={openKey}
          open={openOpen}
          onOpenChange={setOpenOpen}
          onOpen={openGraph}
        />
        <CodeDialog
          open={codeOpen}
          onOpenChange={setCodeOpen}
          format={codeFormat}
        />
        <ExportDialog open={exportOpen} onOpenChange={setExportOpen} />
        <Dialog
          open={confirm !== null}
          onOpenChange={(open) => {
            if (!open) setConfirm(null)
          }}
        >
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {confirm?.title ?? 'Replace the graph?'}
              </DialogTitle>
              <DialogDescription>
                Unsaved changes to the current graph will be lost.
              </DialogDescription>
            </DialogHeader>
            <DialogFooter>
              <Button variant="ghost" onClick={() => setConfirm(null)}>
                Cancel
              </Button>
              <Button
                variant="destructive"
                onClick={() => {
                  confirm?.onConfirm()
                  setConfirm(null)
                }}
              >
                {confirm?.action ?? 'Continue'}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </header>
    </TooltipProvider>
  )
}
