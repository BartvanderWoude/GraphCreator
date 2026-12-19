import { useEffect, useId, useState, type FormEvent } from 'react'
import { toast } from 'sonner'
import { addLoincCode, hasCode } from '@/components/addLoincCode'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { CODES } from '@/lib/copy'
import type { LoincItem } from '@/lib/terminology'
import {
  checkCodeFormat,
  isSystemUri,
  SYSTEM_LABELS,
  systemLabel,
} from '@/model/codes'
import type { GNode, NodeCode } from '@/model/graph'
import { CODE_SYSTEMS } from '@/model/schema'
import { useGraphStore } from '@/store/graphStore'
import { rankedSearch } from '@/store/lookupStore'

const OTHER_SYSTEM = 'other'
const SEARCH_DELAY_MS = 300
const SHOWN_RESULTS = 25
const HINT = 'text-[13px] leading-[1.4] text-muted-foreground'

function kindLine(item: LoincItem): string {
  const parts: string[] = []
  if (item.type === 'quantitative') parts.push(CODES.kindNumeric)
  if (item.type === 'ordinal' || item.type === 'nominal')
    parts.push(CODES.kindCoded)
  if (item.units.length > 0) parts.push(item.units[0])
  return parts.join(' · ')
}

interface SearchResult {
  terms: string
  items: LoincItem[] | null
}

export function FindCodeDialog({
  node,
  open,
  onOpenChange,
}: {
  node: GNode
  open: boolean
  onOpenChange(open: boolean): void
}) {
  const [wasOpen, setWasOpen] = useState(false)
  const [query, setQuery] = useState({ terms: node.name, delay: 0 })
  const [result, setResult] = useState<SearchResult | null>(null)
  const [byHand, setByHand] = useState(false)

  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setQuery({ terms: node.name, delay: 0 })
      setResult(null)
      setByHand(false)
    }
  }

  const terms = query.terms.trim()

  useEffect(() => {
    if (!open || terms === '') return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      rankedSearch(terms, {
        signal: controller.signal,
        keepNoise: true,
        pool: SHOWN_RESULTS,
      }).then(
        (answer) => {
          if (controller.signal.aborted) return
          setResult({
            terms,
            items: answer.ok ? answer.value : null,
          })
        },
        () => {
          if (controller.signal.aborted) return
          setResult({ terms, items: null })
        },
      )
    }, query.delay)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [open, terms, query.delay])

  const shown = terms === '' ? null : result

  const choose = (item: LoincItem) => {
    addLoincCode(node, item)
    onOpenChange(false)
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{CODES.dialogTitle(node.name)}</DialogTitle>
          <DialogDescription>{CODES.dialogIntro}</DialogDescription>
        </DialogHeader>

        <Input
          type="search"
          aria-label={CODES.searchLabel}
          className="rounded-md"
          value={query.terms}
          autoComplete="off"
          spellCheck={false}
          onChange={(e) =>
            setQuery({ terms: e.target.value, delay: SEARCH_DELAY_MS })
          }
        />

        {byHand ? (
          <ByHandForm node={node} onAdded={() => onOpenChange(false)} />
        ) : (
          <Results node={node} result={shown} onChoose={choose} />
        )}

        <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm">
          {!byHand && <span>{CODES.knowTheCode}</span>}
          <Button
            type="button"
            variant="link"
            className="h-auto p-0"
            onClick={() => setByHand(!byHand)}
          >
            {byHand ? CODES.backToSearch : CODES.byHand}
          </Button>
        </p>

        <div className="flex flex-col gap-1.5 border-t pt-3 text-xs leading-[1.4] text-muted-foreground">
          <p>{CODES.dialogSentNote}</p>
          <p>{CODES.loincNotice}</p>
          <p>{CODES.ucumNotice}</p>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Results({
  node,
  result,
  onChoose,
}: {
  node: GNode
  result: SearchResult | null
  onChoose(item: LoincItem): void
}) {
  const id = useId()
  if (result === null) return null
  if (result.items === null) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {CODES.unreachable}
      </p>
    )
  }
  if (result.items.length === 0) {
    return (
      <p role="status" className={HINT}>
        {CODES.noResults(result.terms)}
      </p>
    )
  }
  return (
    <div className="flex flex-col gap-2">
      <h3 id={`${id}-results`} className="gc-label text-muted-foreground">
        {CODES.resultsTitle}
      </h3>
      <ul
        aria-labelledby={`${id}-results`}
        className="-mx-1 flex max-h-80 flex-col gap-0.5 overflow-y-auto px-1 py-0.5"
      >
        {result.items.map((item) => {
          const line = kindLine(item)
          return (
            <li key={item.code}>
              <button
                type="button"
                disabled={hasCode(node, { system: 'loinc', code: item.code })}
                className="flex w-full items-start gap-3 rounded-sm px-2 py-1.5 text-left transition-colors duration-120 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50"
                onClick={() => onChoose(item)}
              >
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span>{item.display}</span>
                  {line !== '' && <span className={HINT}>{line}</span>}
                </span>
                <span className="shrink-0 font-mono text-[11px] leading-[1.6] text-muted-foreground">
                  {`${SYSTEM_LABELS.loinc} ${item.code}`}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}

function ByHandForm({ node, onAdded }: { node: GNode; onAdded(): void }) {
  const id = useId()
  const updateNode = useGraphStore((s) => s.updateNode)
  const [system, setSystem] = useState<string>(CODE_SYSTEMS[0])
  const [uri, setUri] = useState('')
  const [code, setCode] = useState('')
  const [label, setLabel] = useState('')

  const other = system === OTHER_SYSTEM
  const entry: NodeCode = {
    system: other ? uri.trim() : system,
    code: code.trim(),
  }
  const uriOk = !other || isSystemUri(entry.system)
  const duplicate = hasCode(node, entry)
  const problem =
    entry.code !== '' && uriOk && !other ? checkCodeFormat(entry) : null
  const canAdd = entry.code !== '' && uriOk && !duplicate
  const uriProblem = uri.trim() !== '' && !uriOk
  const showDuplicate = entry.code !== '' && uriOk && duplicate
  const codeNote = showDuplicate
    ? CODES.duplicate
    : problem
      ? CODES.formatProblem(problem)
      : null

  const submit = (e: FormEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (!canAdd) return
    updateNode(node.id, {
      codes: [...(node.codes ?? []), { ...entry, display: label.trim() }],
    })
    toast(CODES.addedByHand(systemLabel(entry.system), entry.code))
    onAdded()
  }

  return (
    <form className="flex flex-col gap-4" onSubmit={submit} noValidate>
      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-system`}>{CODES.system}</Label>
        <Select value={system} onValueChange={setSystem}>
          <SelectTrigger id={`${id}-system`} className="w-full rounded-md">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {CODE_SYSTEMS.map((s) => (
              <SelectItem key={s} value={s}>
                {SYSTEM_LABELS[s]}
              </SelectItem>
            ))}
            <SelectItem value={OTHER_SYSTEM}>{CODES.otherSystem}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {other && (
        <div className="flex flex-col gap-2">
          <Label htmlFor={`${id}-uri`}>{CODES.systemUri}</Label>
          <Input
            id={`${id}-uri`}
            type="url"
            className="rounded-md font-mono"
            value={uri}
            autoComplete="off"
            spellCheck={false}
            aria-invalid={uriProblem}
            aria-describedby={uriProblem ? `${id}-uri-problem` : undefined}
            onChange={(e) => setUri(e.target.value)}
          />
          {uriProblem && (
            <p
              id={`${id}-uri-problem`}
              role="status"
              className="text-[13px] leading-[1.4] text-warning-fg"
            >
              {CODES.systemUriProblem}
            </p>
          )}
        </div>
      )}

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-code`}>{CODES.code}</Label>
        <Input
          id={`${id}-code`}
          className="rounded-md font-mono"
          value={code}
          autoComplete="off"
          spellCheck={false}
          aria-describedby={codeNote ? `${id}-problem` : undefined}
          onChange={(e) => setCode(e.target.value)}
        />
        {codeNote && (
          <p
            id={`${id}-problem`}
            role="status"
            className="text-[13px] leading-[1.4] text-warning-fg"
          >
            {codeNote}
          </p>
        )}
      </div>

      <div className="flex flex-col gap-2">
        <Label htmlFor={`${id}-label`}>{CODES.label}</Label>
        <Input
          id={`${id}-label`}
          className="rounded-md"
          value={label}
          autoComplete="off"
          onChange={(e) => setLabel(e.target.value)}
        />
      </div>

      <Button
        type="submit"
        className="self-start rounded-md"
        disabled={!canAdd}
      >
        {CODES.addCode}
      </Button>
    </form>
  )
}
