import { useEffect, useRef, useState } from 'react'
import {
  CheckIcon,
  CircleHelpIcon,
  EllipsisIcon,
  TriangleAlertIcon,
} from 'lucide-react'
import { cn } from 'cn'
import { InfoTip } from '@/components/InfoTip'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CODES, FIELD_TIPS } from '@/lib/copy'
import type { UcumItem } from '@/lib/terminology'
import { suggestUcum } from '@/model/codes'
import type { GNode } from '@/model/graph'
import {
  terminologyClient,
  useLookupStore,
  type LookupStatus,
} from '@/store/lookupStore'

const READ_ONLY = 'cursor-default bg-input/50 dark:bg-input/80'
const HINT = 'text-[13px] leading-[1.4] text-muted-foreground'
const SEARCH_DELAY_MS = 300

export function UnitField({
  id,
  node,
  readOnly,
  onCommit,
}: {
  id: string
  node: GNode
  readOnly: boolean
  onCommit(patch: { unit?: string; unitLabel?: string }): void
}) {
  const unit = node.unit ?? ''
  const unitLabel = node.unitLabel ?? ''
  const [draft, setDraft] = useState(unit)
  const [labelDraft, setLabelDraft] = useState(unitLabel)
  const [seenUnit, setSeenUnit] = useState(unit)
  const [seenLabel, setSeenLabel] = useState(unitLabel)
  const [results, setResults] = useState<UcumItem[]>([])
  const [noMatch, setNoMatch] = useState<string | null>(null)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const request = useRef<AbortController | null>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLUListElement>(null)
  const status = useLookupStore((s) =>
    unit === '' ? undefined : s.ucum[unit]?.status,
  )

  if (seenUnit !== unit) {
    setSeenUnit(unit)
    setDraft(unit)
  }
  if (seenLabel !== unitLabel) {
    setSeenLabel(unitLabel)
    setLabelDraft(unitLabel)
  }

  const stopSearch = () => {
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    request.current?.abort()
    request.current = null
  }

  useEffect(
    () => () => {
      if (timer.current !== null) clearTimeout(timer.current)
      request.current?.abort()
    },
    [],
  )

  const search = (terms: string) => {
    request.current?.abort()
    const controller = new AbortController()
    request.current = controller
    terminologyClient()
      .searchUcum(terms, { signal: controller.signal })
      .then(
        (answer) => {
          if (request.current !== controller) return
          request.current = null
          setResults(answer.ok ? answer.value : [])
          setNoMatch(answer.ok && answer.value.length === 0 ? terms : null)
        },
        () => {
          if (request.current === controller) request.current = null
        },
      )
  }

  const changeDraft = (next: string) => {
    setDraft(next)
    setNoMatch(null)
    if (readOnly) return
    if (timer.current !== null) clearTimeout(timer.current)
    timer.current = null
    const terms = next.trim()
    if (terms === '') {
      stopSearch()
      setResults([])
      return
    }
    timer.current = setTimeout(() => {
      timer.current = null
      search(terms)
    }, SEARCH_DELAY_MS)
  }

  const closeList = () => {
    stopSearch()
    setResults([])
    setNoMatch(null)
  }

  const commit = () => {
    closeList()
    if (draft !== unit) onCommit({ unit: draft })
  }

  const choose = (code: string) => {
    closeList()
    setDraft(code)
    inputRef.current?.focus()
    if (code !== unit) onCommit({ unit: code })
  }

  const commitLabel = () => {
    if (labelDraft !== unitLabel) onCommit({ unitLabel: labelDraft })
  }

  const settled = unit !== '' && draft.trim() === unit
  const mark = settled ? status : undefined
  const suggestion = mark === 'unknown' ? suggestUcum(unit) : null
  const keptLabel = unitLabel === '' ? unit : unitLabel
  const showList = !readOnly && results.length > 0

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center gap-1">
        <Label htmlFor={id}>{CODES.unitTitle}</Label>
        <InfoTip label={CODES.unitTitle} text={FIELD_TIPS.unit} />
      </div>
      <div className="grid grid-cols-2 gap-2">
        <div className="flex min-w-0 flex-col gap-1">
          <div className="relative">
            <Input
              id={id}
              ref={inputRef}
              className={cn(
                'rounded-md',
                mark !== undefined && 'pr-8',
                readOnly && READ_ONLY,
              )}
              value={draft}
              readOnly={readOnly}
              placeholder={CODES.unitPlaceholder}
              autoComplete="off"
              aria-describedby={`${id}-code`}
              onChange={(e) => changeDraft(e.target.value)}
              onBlur={(e) => {
                if (listRef.current?.contains(e.relatedTarget)) return
                commit()
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  commit()
                }
              }}
            />
            {mark !== undefined && <StatusMark status={mark} />}
          </div>
          <p id={`${id}-code`} className={HINT}>
            {CODES.unitCode}
          </p>
        </div>
        <div className="flex min-w-0 flex-col gap-1">
          <Input
            id={`${id}-label`}
            className={cn('rounded-md', readOnly && READ_ONLY)}
            value={labelDraft}
            readOnly={readOnly}
            disabled={draft.trim() === ''}
            autoComplete="off"
            onChange={(e) => setLabelDraft(e.target.value)}
            onBlur={commitLabel}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                commitLabel()
              }
            }}
          />
          <label htmlFor={`${id}-label`} className={HINT}>
            {CODES.unitLabel}
          </label>
        </div>
      </div>
      {showList && (
        <ul
          ref={listRef}
          className="flex flex-col rounded-md border border-border py-1"
          onBlur={(e) => {
            if (e.currentTarget.contains(e.relatedTarget)) return
            if (e.relatedTarget === inputRef.current) return
            commit()
          }}
        >
          {results.map((item) => (
            <li key={item.code}>
              <button
                type="button"
                className="flex w-full items-baseline gap-2 px-2.5 py-1 text-left text-[13px] leading-[1.4] transition-colors duration-120 outline-none hover:bg-muted focus-visible:bg-muted focus-visible:ring-1 focus-visible:ring-ring"
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => choose(item.code)}
              >
                <span className="shrink-0 font-mono">{item.code}</span>
                <span className="min-w-0 text-muted-foreground">
                  {item.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {!readOnly && !showList && noMatch !== null && (
        <p role="status" className={HINT}>
          {CODES.unitNoResults(noMatch)}
        </p>
      )}
      {mark === 'unknown' &&
        !readOnly &&
        (suggestion !== null ? (
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-auto min-h-7 self-start rounded-md py-1 text-left whitespace-normal normal-case"
            onClick={() => {
              closeList()
              setDraft(suggestion)
              onCommit({ unit: suggestion, unitLabel: keptLabel })
            }}
          >
            {CODES.unitFix(suggestion, keptLabel)}
          </Button>
        ) : (
          <p className={HINT}>{CODES.unitNoFix}</p>
        ))}
    </div>
  )
}

function StatusMark({ status }: { status: LookupStatus }) {
  const place =
    'absolute top-1/2 right-2 flex size-4 -translate-y-1/2 items-center justify-center'
  if (status !== 'unknown') {
    const text =
      status === 'unchecked'
        ? CODES.unitUnchecked
        : status === 'ok'
          ? CODES.statusOk
          : CODES.statusPending
    const Icon =
      status === 'unchecked'
        ? CircleHelpIcon
        : status === 'ok'
          ? CheckIcon
          : EllipsisIcon
    return (
      <span
        role="img"
        data-status={status}
        aria-label={text}
        title={text}
        className={cn(
          place,
          status === 'ok' ? 'text-accent-foreground' : 'text-muted-foreground',
        )}
      >
        <Icon aria-hidden className="size-4" strokeWidth={1.75} />
      </span>
    )
  }
  const Icon = TriangleAlertIcon
  return (
    <span
      aria-hidden
      data-status={status}
      className={cn(place, 'pointer-events-none text-warning-fg')}
    >
      <Icon className="size-4" strokeWidth={1.75} />
    </span>
  )
}
