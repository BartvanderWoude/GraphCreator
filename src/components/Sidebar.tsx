import { Fragment, useState, type ReactElement, type ReactNode } from 'react'
import {
  BookOpen,
  ChevronDown,
  CirclePlus,
  Download,
  FileOutput,
  FilePlus,
  FolderOpen,
  Lock,
  LockOpen,
  Maximize,
  Moon,
  MousePointer2,
  Network,
  Sparkles,
  Spline,
  Sun,
  type LucideIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { ResizeHandle } from '@/components/ResizeHandle'
import { useFileActions } from '@/components/fileActionsContext'
import { useCanvasActions } from '@/components/useToolShortcuts'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { GRAPH_LOCK } from '@/lib/copy'
import {
  SIDEBAR_ICONS_PX,
  SIDEBAR_MIN_PX,
  SIDEBAR_SNAP_PX,
  snapSidebar,
} from '@/lib/panelSize'
import { EXPORT_FILES, EXPORT_FORMATS } from '@/model/fileFormat'
import { useGraphStore } from '@/store/graphStore'
import { useLessonStore } from '@/store/lessonStore'
import { useThemeStore } from '@/store/themeStore'
import { useUiStore } from '@/store/uiStore'

const LESSON_LOCK = 'Not available during a lesson.'

const ITEM =
  'relative flex h-8 w-full shrink-0 items-center gap-2.5 rounded-sm px-2 text-left text-sm text-foreground transition-colors duration-120 outline-none hover:bg-secondary focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 aria-expanded:bg-secondary [&_svg]:shrink-0 [&_svg]:text-muted-foreground'
const ITEM_ACTIVE =
  'bg-accent text-accent-foreground before:absolute before:inset-y-0 before:left-0 before:w-0.5 before:bg-primary hover:bg-accent [&_svg]:text-accent-foreground'
const ICON = { className: 'size-4', strokeWidth: 1.75, 'aria-hidden': true }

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

function Group({
  title,
  collapsed,
  children,
}: {
  title: string
  collapsed: boolean
  children: ReactNode
}) {
  return (
    <div role="group" aria-label={title} className="flex flex-col gap-0.5">
      {collapsed ? (
        <div aria-hidden="true" className="mx-2 my-1.5 h-px bg-border" />
      ) : (
        <p
          aria-hidden="true"
          className="px-2 pt-4 pb-1 gc-label text-muted-foreground"
        >
          {title}
        </p>
      )}
      {children}
    </div>
  )
}

function Tip({
  show,
  label,
  keyLabel,
  reason,
  focusable,
  children,
}: {
  show: boolean
  label: string
  keyLabel?: string
  reason?: string
  focusable: boolean
  children: ReactElement
}) {
  if (!show) return children
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {focusable ? (
          <span
            tabIndex={0}
            className="block rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            {children}
          </span>
        ) : (
          children
        )}
      </TooltipTrigger>
      <TooltipContent side="right" sideOffset={8}>
        <span>{label}</span>
        {keyLabel !== undefined && (
          <kbd
            data-slot="kbd"
            className="ml-2 rounded-sm bg-background/15 px-1.5 font-mono text-[11px] leading-5"
          >
            {keyLabel}
          </kbd>
        )}
        {reason !== undefined && (
          <span className="block max-w-56">{reason}</span>
        )}
      </TooltipContent>
    </Tooltip>
  )
}

function Item({
  label,
  text,
  shortcut,
  keyLabel,
  icon: Icon,
  active,
  pressed,
  disabled,
  reason,
  collapsed,
  className,
  onClick,
}: {
  label: string
  text?: string
  shortcut?: string
  keyLabel?: string
  icon: LucideIcon
  active?: boolean
  pressed?: boolean
  disabled?: boolean
  reason?: string
  collapsed: boolean
  className?: string
  onClick: () => void
}) {
  const showReason = disabled === true && reason !== undefined
  return (
    <Tip
      show={collapsed || showReason}
      label={label}
      keyLabel={keyLabel}
      reason={showReason ? reason : undefined}
      focusable={showReason}
    >
      <button
        type="button"
        aria-label={label}
        aria-keyshortcuts={shortcut}
        aria-pressed={pressed ?? active}
        disabled={disabled}
        onClick={onClick}
        className={cn(
          ITEM,
          collapsed && 'justify-center px-0',
          (active ?? false) && ITEM_ACTIVE,
          className,
        )}
      >
        <Icon {...ICON} />
        {!collapsed && (
          <>
            <span className="min-w-0 flex-1 truncate">{text ?? label}</span>
            {keyLabel !== undefined && (
              <kbd className="font-mono text-[11px] text-muted-foreground">
                {keyLabel}
              </kbd>
            )}
          </>
        )}
      </button>
    </Tip>
  )
}

function SaveItem({ collapsed }: { collapsed: boolean }) {
  const files = useFileActions()
  return (
    <div
      className={cn('flex', collapsed ? 'flex-col gap-0.5' : 'items-center')}
    >
      <Item
        label="Save"
        icon={Download}
        collapsed={collapsed}
        className="min-w-0 flex-1"
        onClick={() => files.openCode('yaml')}
      />
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label="Save as…"
            title={collapsed ? 'Save as…' : undefined}
            className={cn(ITEM, 'justify-center px-0', !collapsed && 'w-8')}
          >
            {collapsed ? <FileOutput {...ICON} /> : <ChevronDown {...ICON} />}
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent side="right" align="start" className="w-auto">
          {EXPORT_FORMATS.map((format) => (
            <Fragment key={format}>
              <DropdownMenuItem onSelect={() => files.openCode(format)}>
                {EXPORT_FILES[format].label}…
              </DropdownMenuItem>
              {format === 'dagitty' && <DropdownMenuSeparator />}
            </Fragment>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  )
}

/** Needs a surrounding provider: https://reactflow.dev/api-reference/react-flow-provider */
export function Sidebar() {
  const tool = useUiStore((s) => s.tool)
  const setTool = useUiStore((s) => s.setTool)
  const openLessons = useUiStore((s) => s.openLessons)
  const userCollapsed = useUiStore((s) => s.sidebarCollapsed)
  const userWidth = useUiStore((s) => s.sidebarWidth)
  const setSidebar = useUiStore((s) => s.setSidebar)
  const view = useCanvasActions()
  const files = useFileActions()
  const locked = useGraphStore((s) => s.graph.locked === true)
  const setLocked = useGraphStore((s) => s.setLocked)
  const lessonId = useLessonStore((s) => s.active?.lessonId ?? null)
  const inLesson = lessonId !== null
  const [lessonSize, setLessonSize] = useState<{
    lessonId: string
    collapsed: boolean
    width: number
  } | null>(null)
  const ownSize =
    lessonSize !== null && lessonSize.lessonId === lessonId ? lessonSize : null
  const collapsed = inLesson ? (ownSize?.collapsed ?? true) : userCollapsed
  const expandedWidth = ownSize?.width ?? userWidth

  function resize(px: number, byKey: boolean) {
    const opening = byKey && collapsed && px > SIDEBAR_ICONS_PX
    const next = snapSidebar(opening ? SIDEBAR_SNAP_PX : px)
    const width = next.collapsed ? expandedWidth : next.width
    if (lessonId === null) setSidebar(next.collapsed, width)
    else setLessonSize({ lessonId, collapsed: next.collapsed, width })
  }
  const isDark = useThemeStore((s) => s.theme === 'dark')
  const setTheme = useThemeStore((s) => s.setTheme)

  function addNode() {
    if (tool !== 'add') {
      setTool('add')
      return
    }
    view.addNodeAtCentre()
    setTool('select')
  }

  function toggleLock() {
    const on = !locked
    setLocked(on)
    if (on && (tool === 'add' || tool === 'connect')) setTool('select')
  }

  return (
    <TooltipProvider delayDuration={300}>
      <div
        className="relative"
        style={{
          width: collapsed ? SIDEBAR_ICONS_PX : expandedWidth,
          minWidth: collapsed ? SIDEBAR_ICONS_PX : SIDEBAR_MIN_PX,
        }}
      >
        <nav
          aria-label="Sidebar"
          className="flex h-full flex-col overflow-x-hidden overflow-y-auto border-r bg-background px-2 py-3"
        >
          <div
            className={cn(
              'flex h-8 shrink-0 items-center gap-2.5 px-2',
              collapsed && 'justify-center px-0',
            )}
          >
            <Logo />
            {!collapsed && (
              <span className="truncate text-[15px] font-medium tracking-[-0.01em]">
                GraphCreator
              </span>
            )}
          </div>

          <Group title="Tools" collapsed={collapsed}>
            <Item
              label="Select"
              shortcut="V"
              keyLabel="V"
              icon={MousePointer2}
              active={tool === 'select'}
              collapsed={collapsed}
              onClick={() => setTool('select')}
            />
            <Item
              label="Add node"
              shortcut="N"
              keyLabel="N"
              icon={CirclePlus}
              active={tool === 'add'}
              disabled={locked}
              reason={GRAPH_LOCK.reason}
              collapsed={collapsed}
              onClick={addNode}
            />
            <Item
              label="Connect"
              shortcut="C"
              keyLabel="C"
              icon={Spline}
              active={tool === 'connect'}
              disabled={locked}
              reason={GRAPH_LOCK.reason}
              collapsed={collapsed}
              onClick={() => setTool('connect')}
            />
          </Group>

          <Group title="View" collapsed={collapsed}>
            <Item
              label="Auto-layout"
              shortcut="L"
              keyLabel="L"
              icon={Network}
              disabled={locked}
              reason={GRAPH_LOCK.reason}
              collapsed={collapsed}
              onClick={view.autoLayout}
            />
            <Item
              label="Fit view"
              shortcut="F"
              keyLabel="F"
              icon={Maximize}
              collapsed={collapsed}
              onClick={view.fitView}
            />
          </Group>

          <Group title="Graph" collapsed={collapsed}>
            <Item
              label="New"
              icon={FilePlus}
              disabled={inLesson}
              reason={LESSON_LOCK}
              collapsed={collapsed}
              onClick={files.newGraph}
            />
            <Item
              label="Open…"
              icon={FolderOpen}
              disabled={inLesson}
              reason={LESSON_LOCK}
              collapsed={collapsed}
              onClick={files.openGraphDialog}
            />
            <SaveItem collapsed={collapsed} />
            <Item
              label={GRAPH_LOCK.label}
              icon={locked ? Lock : LockOpen}
              active={locked}
              disabled={inLesson}
              reason={LESSON_LOCK}
              collapsed={collapsed}
              onClick={toggleLock}
            />
          </Group>

          <div className="mt-auto flex flex-col gap-0.5 pt-4">
            <Item
              label="Getting started"
              icon={Sparkles}
              collapsed={collapsed}
              onClick={() => useLessonStore.getState().start('tour')}
            />
            <Item
              label="Lessons"
              icon={BookOpen}
              collapsed={collapsed}
              onClick={openLessons}
            />
            <Item
              label="Dark mode"
              icon={isDark ? Sun : Moon}
              pressed={isDark}
              collapsed={collapsed}
              onClick={() => setTheme(isDark ? 'light' : 'dark')}
            />
          </div>
        </nav>
        <ResizeHandle
          label="Resize sidebar"
          edge="right"
          value={collapsed ? SIDEBAR_ICONS_PX : expandedWidth}
          min={SIDEBAR_ICONS_PX}
          onResize={resize}
        />
      </div>
    </TooltipProvider>
  )
}
