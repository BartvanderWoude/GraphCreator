import { useRef, useState } from 'react'
import { ImageDown, Link, TriangleAlert } from 'lucide-react'
import { plural, useFileActions } from '@/components/fileActionsContext'
import { Button } from '@/components/ui/button'
import { GRAPH_LOCK } from '@/lib/copy'
import { useGraphStore } from '@/store/graphStore'

const ICON = { className: 'size-4', strokeWidth: 1.75, 'aria-hidden': true }

export function GraphHeader() {
  const name = useGraphStore((s) => s.graph.name)
  const nodeCount = useGraphStore((s) => s.graph.nodes.length)
  const edgeCount = useGraphStore((s) => s.graph.edges.length)
  const setGraphName = useGraphStore((s) => s.setGraphName)
  const locked = useGraphStore((s) => s.graph.locked === true)
  const files = useFileActions()

  const [nameDraft, setNameDraft] = useState<string | null>(null)
  const cancelNameEdit = useRef(false)

  function commitName() {
    if (nameDraft !== null && !cancelNameEdit.current) setGraphName(nameDraft)
    cancelNameEdit.current = false
    setNameDraft(null)
  }

  return (
    <header
      aria-label="Graph"
      className="flex shrink-0 items-start gap-4 px-5 pt-3 pb-3"
    >
      <div className="flex min-w-0 flex-1 flex-col">
        <input
          aria-label="Graph name"
          placeholder="Untitled graph"
          className="-mx-1.5 h-10 w-full max-w-xl min-w-0 rounded-sm border border-transparent bg-transparent px-1.5 text-[28px] leading-none font-light tracking-[-0.02em] text-foreground transition-colors outline-none placeholder:text-muted-foreground hover:border-border focus-visible:border-ring focus-visible:ring-1 focus-visible:ring-ring"
          readOnly={locked}
          title={locked ? GRAPH_LOCK.reason : undefined}
          value={nameDraft ?? name ?? ''}
          onFocus={() => setNameDraft(name ?? '')}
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
        <div className="mt-1 flex h-6 items-center gap-3">
          <p className="font-mono text-xs text-muted-foreground">
            {plural(nodeCount, 'node')} · {plural(edgeCount, 'edge')}
          </p>
          {files.warnings.length > 0 && (
            <button
              type="button"
              onClick={files.showWarnings}
              className="inline-flex h-6 items-center gap-1.5 rounded-sm border border-warning-border bg-warning-bg px-1.5 gc-label text-warning-fg transition-[filter] duration-120 outline-none hover:brightness-95 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background"
            >
              <TriangleAlert
                className="size-3.5"
                strokeWidth={1.75}
                aria-hidden="true"
              />
              {plural(files.warnings.length, 'warning')}
            </button>
          )}
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2 pt-1">
        <Button variant="outline" onClick={files.share}>
          <Link {...ICON} />
          Share
        </Button>
        <Button onClick={files.openExport}>
          <ImageDown {...ICON} />
          Export…
        </Button>
      </div>
    </header>
  )
}
