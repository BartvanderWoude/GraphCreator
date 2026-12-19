import { useMemo, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { CodeDialog } from '@/components/CodeDialog'
import { ExportDialog } from '@/components/ExportDialog'
import { IssuesDialog } from '@/components/IssuesDialog'
import { OpenDialog } from '@/components/OpenDialog'
import {
  FileActionsContext,
  plural,
  type FileActions,
} from '@/components/fileActionsContext'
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
import { copyShareLink } from '@/lib/shareLink'
import type { ExportFormat } from '@/model/fileFormat'
import { emptyGraph, type Graph } from '@/model/graph'
import type { Issue } from '@/model/result'
import { validateGraph } from '@/model/validate'
import { lookupWarnings, useLookupStore } from '@/store/lookupStore'
import { useGraphStore } from '@/store/graphStore'
import { lessonEvent } from '@/store/lessonEvents'

type IssuesView =
  { kind: 'warnings' } | { kind: 'fixed'; title: string; issues: Issue[] }

async function shareGraph(graph: Graph): Promise<void> {
  if (await copyShareLink(graph)) lessonEvent({ kind: 'link-copied' })
}

export function FileActionsProvider({ children }: { children: ReactNode }) {
  const graph = useGraphStore((s) => s.graph)
  const replaceGraph = useGraphStore((s) => s.replaceGraph)
  const view = useCanvasActions()

  const loinc = useLookupStore((s) => s.loinc)
  const ucum = useLookupStore((s) => s.ucum)
  const warnings = useMemo(
    () => [
      ...validateGraph(graph).warnings,
      ...lookupWarnings(graph, { loinc, ucum }),
    ],
    [graph, loinc, ucum],
  )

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

  function openGraph(opened: Graph, openWarnings: Issue[]) {
    confirmReplace('Open this graph?', 'Open', () => {
      replaceGraph(opened)
      setOpenOpen(false)
      setOpenKey((k) => k + 1)
      view.fitView()
      toastWarnings('Opened', openWarnings)
    })
  }

  const actions: FileActions = {
    warnings,
    newGraph: () =>
      confirmReplace('Start a new graph?', 'New graph', () =>
        replaceGraph(emptyGraph()),
      ),
    openGraphDialog: () => setOpenOpen(true),
    openCode: (format) => {
      setCodeFormat(format)
      setCodeOpen(true)
    },
    openExport: () => setExportOpen(true),
    share: () => void shareGraph(useGraphStore.getState().graph),
    showWarnings: () => setIssuesView({ kind: 'warnings' }),
  }

  return (
    <FileActionsContext.Provider value={actions}>
      {children}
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
            <DialogTitle>{confirm?.title ?? 'Replace the graph?'}</DialogTitle>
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
    </FileActionsContext.Provider>
  )
}
