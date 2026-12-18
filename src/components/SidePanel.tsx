import { useEffect } from 'react'
import { ChevronLeft } from 'lucide-react'
import { AnalysisPanel } from '@/components/AnalysisPanel'
import { DisplaySection } from '@/components/DisplaySection'
import { EdgeEditor } from '@/components/EdgeEditor'
import { NodeEditor } from '@/components/NodeEditor'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { ResizeHandle } from '@/components/ResizeHandle'
import { PANEL_HELP } from '@/lib/copy'
import {
  SIDE_PANEL_MIN_PX,
  SIDE_PANEL_SNAP_PX,
  SIDE_PANEL_STRIP_PX,
  snapSidePanel,
} from '@/lib/panelSize'
import { useGraphStore } from '@/store/graphStore'
import { useUiStore, type SidePanelTab } from '@/store/uiStore'

export function SidePanel() {
  const tab = useUiStore((s) => s.sidePanelTab)
  const setTab = useUiStore((s) => s.setSidePanelTab)
  const width = useUiStore((s) => s.sidePanelWidth)
  const collapsed = useUiStore((s) => s.sidePanelCollapsed)
  const setSidePanel = useUiStore((s) => s.setSidePanel)

  function resize(px: number, byKey: boolean) {
    const opening = byKey && collapsed && px > SIDE_PANEL_STRIP_PX
    const next = snapSidePanel(opening ? SIDE_PANEL_SNAP_PX : px)
    setSidePanel(next.collapsed, next.collapsed ? width : next.width)
  }

  useEffect(
    () =>
      useGraphStore.subscribe((state, prev) => {
        if (state.selection !== null && state.selection !== prev.selection) {
          useUiStore.getState().setSidePanelTab('edit')
        }
      }),
    [],
  )

  return (
    <div
      className="relative"
      style={{
        width: collapsed ? SIDE_PANEL_STRIP_PX : width,
        minWidth: collapsed ? SIDE_PANEL_STRIP_PX : SIDE_PANEL_MIN_PX,
      }}
    >
      <ResizeHandle
        label="Resize side panel"
        edge="left"
        value={collapsed ? SIDE_PANEL_STRIP_PX : width}
        min={SIDE_PANEL_STRIP_PX}
        onResize={resize}
      />
      {collapsed ? (
        <button
          type="button"
          aria-label="Show side panel"
          title="Show side panel"
          onClick={() => setSidePanel(false, width)}
          className="group/show relative block h-full w-full border-l border-border bg-accent transition-colors duration-120 outline-none hover:bg-primary/20 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
        >
          <span className="absolute top-1/2 -left-3.5 z-30 flex h-14 w-7 -translate-y-1/2 items-center justify-center rounded-sm border border-border bg-accent text-accent-foreground transition-colors duration-120 group-hover/show:bg-primary group-hover/show:text-primary-foreground">
            <ChevronLeft
              className="size-4"
              strokeWidth={2}
              aria-hidden="true"
            />
          </span>
        </button>
      ) : (
        <aside
          aria-label="Side panel"
          className="h-full overflow-y-auto border-l border-border bg-canvas p-3 text-sm text-foreground"
        >
          <Tabs
            value={tab}
            onValueChange={(value) => setTab(value as SidePanelTab)}
            className="gap-3"
          >
            <TabsList aria-label="Side panel view">
              <TabsTrigger value="edit">Edit</TabsTrigger>
              <TabsTrigger value="analysis">Analysis</TabsTrigger>
            </TabsList>
            <TabsContent value="edit">
              <EditView />
            </TabsContent>
            <TabsContent value="analysis">
              <AnalysisPanel />
            </TabsContent>
          </Tabs>
        </aside>
      )}
    </div>
  )
}

function EditView() {
  const node = useGraphStore((s) =>
    s.selection?.kind === 'node'
      ? s.graph.nodes.find((n) => n.id === s.selection?.id)
      : undefined,
  )
  const edge = useGraphStore((s) =>
    s.selection?.kind === 'edge'
      ? s.graph.edges.find((e) => e.id === s.selection?.id)
      : undefined,
  )
  const revision = useGraphStore((s) => s.revision)

  if (node) {
    return (
      <div className="border border-border bg-background p-3">
        <NodeEditor key={`${node.id}:${revision}`} node={node} />
      </div>
    )
  }
  if (edge) {
    return (
      <div className="border border-border bg-background p-3">
        <EdgeEditor key={`${edge.id}:${revision}`} edge={edge} />
      </div>
    )
  }
  return (
    <div className="flex flex-col gap-3">
      <div className="border border-border bg-background p-3">
        <DisplaySection />
      </div>
      <div className="border border-border bg-background p-3">
        <PanelHelp />
      </div>
    </div>
  )
}

function PanelHelp() {
  return (
    <section aria-label="Help" className="flex flex-col gap-4">
      <h2 className="gc-label">{PANEL_HELP.title}</h2>
      <dl className="flex flex-col gap-3">
        {PANEL_HELP.rows.map((row) => (
          <div key={row.action} className="flex flex-col gap-0.5">
            <dt className="font-medium">{row.action}</dt>
            <dd className="text-[13px] leading-[1.4] text-muted-foreground">
              {row.how}
            </dd>
          </div>
        ))}
      </dl>
    </section>
  )
}
