import { useEffect, useId, useState } from 'react'
import {
  CheckIcon,
  CircleHelpIcon,
  DotIcon,
  EllipsisIcon,
  SearchIcon,
  TriangleAlertIcon,
  XIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { addLoincCode } from '@/components/addLoincCode'
import { FindCodeDialog } from '@/components/FindCodeDialog'
import { InfoTip } from '@/components/InfoTip'
import { Button } from '@/components/ui/button'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@/components/ui/tooltip'
import { CODES, FIELD_TIPS } from '@/lib/copy'
import { checkCodeFormat, codeKey, systemLabel } from '@/model/codes'
import { orderForUnit, SHOWN_SUGGESTIONS } from '@/model/commonCodes'
import type { GNode, NodeCode } from '@/model/graph'
import { useGraphStore } from '@/store/graphStore'
import { useLessonStore } from '@/store/lessonStore'
import {
  codeStatus,
  lookupWarnings,
  useLookupStore,
  type CodeStatus,
} from '@/store/lookupStore'

const HINT = 'text-[13px] leading-[1.4] text-muted-foreground'

export function CodesSection({ node }: { node: GNode }) {
  const id = useId()
  const graph = useGraphStore((s) => s.graph)
  const updateNode = useGraphStore((s) => s.updateNode)
  const lessonActive = useLessonStore((s) => s.active !== null)
  const loinc = useLookupStore((s) => s.loinc)
  const ucum = useLookupStore((s) => s.ucum)
  const suggestFor = useLookupStore((s) => s.suggestFor)
  const suggestion = useLookupStore((s) => s.suggestions[node.name.trim()])
  const [dialogOpen, setDialogOpen] = useState(false)

  const locked = graph.locked === true
  const codes = node.codes ?? []
  const editable = !locked && !lessonActive
  const suggesting = editable && !codes.some((c) => c.system === 'loinc')

  useEffect(() => {
    if (suggesting) suggestFor(node.name)
  }, [suggesting, node.id, node.name, suggestFor])

  const warningsOf = (code: NodeCode): string[] => {
    const reason = checkCodeFormat(code)
    const texts = reason === null ? [] : [CODES.formatProblem(reason)]
    if (code.system !== 'loinc') return texts
    const quoted = `"${code.code}"`
    for (const issue of lookupWarnings(graph, { loinc, ucum })) {
      if (issue.nodeId === node.id && issue.message.includes(quoted))
        texts.push(issue.message)
    }
    return texts
  }

  const remove = (index: number) =>
    updateNode(node.id, { codes: codes.filter((_, i) => i !== index) })

  const makePrimary = (index: number) =>
    updateNode(node.id, {
      codes: [codes[index], ...codes.filter((_, i) => i !== index)],
    })

  const pending = suggestion?.status === 'pending'
  const items = suggesting && !pending ? (suggestion?.items ?? []) : []
  const suggested = orderForUnit(items, node.unit).slice(0, SHOWN_SUGGESTIONS)

  return (
    <div
      role="group"
      aria-labelledby={`${id}-codes`}
      className="flex flex-col gap-2"
    >
      <div className="flex items-center gap-1">
        <span
          id={`${id}-codes`}
          className="font-mono text-[11px] leading-none font-medium tracking-[0.06em] text-muted-foreground uppercase"
        >
          {CODES.title}
        </span>
        <InfoTip label={CODES.title} text={FIELD_TIPS.codes} />
      </div>

      {codes.length > 0 && (
        <TooltipProvider>
          <ul className="flex flex-col gap-1" aria-label={CODES.title}>
            {codes.map((code, i) => (
              <CodeRow
                key={codeKey(code)}
                code={code}
                status={codeStatus(node, code, { loinc })}
                warnings={warningsOf(code)}
                readOnly={locked}
                onRemove={() => remove(i)}
                onMakePrimary={i > 0 ? () => makePrimary(i) : undefined}
              />
            ))}
          </ul>
        </TooltipProvider>
      )}

      {suggested.length > 0 && (
        <div className="flex flex-col gap-1.5">
          <p id={`${id}-suggested`} className={HINT}>
            {CODES.suggestedFor(node.name)}
          </p>
          <ul
            aria-labelledby={`${id}-suggested`}
            className="flex flex-col gap-2"
          >
            {suggested.map((item) => (
              <li
                key={item.code}
                aria-label={`${systemLabel('loinc')} ${item.code}`}
                className="flex items-start gap-2"
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span title={item.display} className="line-clamp-2">
                    {item.display}
                  </span>
                  <span className="flex flex-wrap gap-x-2 font-mono text-xs text-muted-foreground">
                    <span>{item.code}</span>
                    {item.units.length > 0 && <span>{item.units[0]}</span>}
                  </span>
                </span>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="shrink-0 rounded-md"
                  aria-label={CODES.addSuggested(item.code)}
                  onClick={() => addLoincCode(node, item)}
                >
                  {CODES.add}
                </Button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {editable && !(suggesting && pending) && (
        <Button
          type="button"
          variant={suggested.length > 0 ? 'ghost' : 'outline'}
          size="sm"
          className={cn(
            'self-start rounded-md',
            suggested.length > 0 && '-ml-2 px-2',
          )}
          onClick={() => setDialogOpen(true)}
        >
          {suggested.length > 0 ? (
            CODES.more
          ) : (
            <>
              <SearchIcon data-icon="inline-start" strokeWidth={1.75} />
              {CODES.findCode}
            </>
          )}
        </Button>
      )}

      {editable && <p className={HINT}>{CODES.sentNote}</p>}

      {editable && (
        <FindCodeDialog
          node={node}
          open={dialogOpen}
          onOpenChange={setDialogOpen}
        />
      )}
    </div>
  )
}

const MARK_ICONS: Record<CodeStatus, typeof CheckIcon> = {
  ok: CheckIcon,
  warning: TriangleAlertIcon,
  pending: EllipsisIcon,
  unchecked: CircleHelpIcon,
  'format-only': DotIcon,
}

const MARK_TONES: Record<CodeStatus, string> = {
  ok: 'text-primary',
  warning: 'text-warning-fg',
  pending: 'text-muted-foreground',
  unchecked: 'text-muted-foreground',
  'format-only': 'text-muted-foreground',
}

function markText(status: CodeStatus, warnings: string[]): string | null {
  if (status === 'warning') return warnings.join(' ') || null
  if (status === 'ok') return CODES.statusOk
  if (status === 'pending') return CODES.statusPending
  if (status === 'unchecked') return CODES.statusUnchecked
  if (status === 'format-only') return CODES.statusFormatOnly
  return null
}

function StatusMark({
  status,
  warnings,
}: {
  status: CodeStatus
  warnings: string[]
}) {
  const Icon = MARK_ICONS[status]
  const text = markText(status, warnings)
  const icon = <Icon aria-hidden className="size-4" strokeWidth={1.75} />
  const box = cn(
    'inline-flex size-5 shrink-0 items-center justify-center rounded-sm',
    MARK_TONES[status],
  )
  if (text === null) {
    return (
      <span data-status={status} className={box}>
        {icon}
      </span>
    )
  }
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          role="img"
          tabIndex={0}
          aria-label={text}
          data-status={status}
          className={cn(
            box,
            'outline-none focus-visible:ring-2 focus-visible:ring-ring',
          )}
        >
          {icon}
        </span>
      </TooltipTrigger>
      <TooltipContent
        side="top"
        sideOffset={4}
        className="max-w-64 text-[13px] leading-[1.4]"
      >
        {text}
      </TooltipContent>
    </Tooltip>
  )
}

function CodeRow({
  code,
  status,
  warnings,
  readOnly,
  onRemove,
  onMakePrimary,
}: {
  code: NodeCode
  status: CodeStatus
  warnings: string[]
  readOnly: boolean
  onRemove(): void
  onMakePrimary: (() => void) | undefined
}) {
  const system = systemLabel(code.system)
  const name = `${system} ${code.code}`
  const text = (
    <>
      <span
        title={system}
        className="max-w-24 shrink-0 truncate font-mono text-[11px] font-medium tracking-[0.06em] text-muted-foreground"
      >
        {system}
      </span>
      <span className="shrink-0 font-mono text-xs">{code.code}</span>
      {code.display !== undefined && (
        <span
          title={code.display}
          className="min-w-0 flex-1 truncate text-left text-muted-foreground"
        >
          {code.display}
        </span>
      )}
    </>
  )
  const body = 'flex min-w-0 flex-1 items-baseline gap-2 py-1'
  return (
    <li aria-label={name} className="flex items-center gap-1.5">
      <StatusMark status={status} warnings={warnings} />
      {readOnly || onMakePrimary === undefined ? (
        <span className={body}>{text}</span>
      ) : (
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              className={cn(
                body,
                'rounded-sm transition-colors duration-120 outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring',
              )}
            >
              {text}
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="start">
            <DropdownMenuItem onSelect={onMakePrimary}>
              {CODES.makePrimary}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
      {!readOnly && (
        <Button
          type="button"
          variant="ghost"
          size="icon-sm"
          className="shrink-0 rounded-md text-muted-foreground"
          aria-label={CODES.removeCode(name)}
          onClick={onRemove}
        >
          <XIcon strokeWidth={1.75} />
        </Button>
      )}
    </li>
  )
}
