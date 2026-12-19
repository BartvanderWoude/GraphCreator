import { create } from 'zustand'
import { loadCommonCodes } from '@/lib/commonLoinc'
import {
  isValidUcum,
  LOINC_SEARCH_MAX,
  lookupLoinc,
  searchLoinc,
  searchUcum,
  type LoincItem,
  type Lookup,
  type TerminologyClient,
} from '@/lib/terminology'
import {
  checkCodeFormat,
  kindFitsType,
  loincKind,
  suggestUcum,
} from '@/model/codes'
import { rankCandidates, SUGGESTION_POOL } from '@/model/commonCodes'
import type { GNode, Graph, NodeCode } from '@/model/graph'
import type { Issue } from '@/model/result'

export type LookupStatus = 'pending' | 'ok' | 'unknown' | 'unchecked'

export type CodeStatus =
  'ok' | 'warning' | 'pending' | 'unchecked' | 'format-only'

export const MAX_LOOKUPS_AT_ONCE = 4

export interface LookupState {
  loinc: Record<string, { status: LookupStatus; item?: LoincItem }>
  ucum: Record<string, { status: LookupStatus }>
  suggestions: Record<string, { status: LookupStatus; items: LoincItem[] }>

  checkGraph(graph: Graph): void
  suggestFor(name: string): void
  retryUnchecked(): void
}

let client: TerminologyClient = {
  searchLoinc,
  lookupLoinc,
  isValidUcum,
  searchUcum,
}

export function setTerminologyClient(next: TerminologyClient): void {
  client = next
}

export function terminologyClient(): TerminologyClient {
  return client
}

const LOINC_SYSTEM = 'loinc'

export async function rankedSearch(
  terms: string,
  opts?: { signal?: AbortSignal; keepNoise?: boolean },
): Promise<Lookup<LoincItem[]>> {
  const common = await loadCommonCodes()
  let answer: Lookup<LoincItem[]>
  try {
    answer = await client.searchLoinc(terms, {
      max: LOINC_SEARCH_MAX,
      signal: opts?.signal,
    })
  } catch (error) {
    if (opts?.signal?.aborted) throw error
    answer = { ok: false }
  }
  const ranked = rankCandidates(terms, answer.ok ? answer.value : [], common, {
    keepNoise: opts?.keepNoise,
  })
  if (!answer.ok && ranked.length === 0) return { ok: false }
  return { ok: true, value: ranked }
}

const waiting: (() => Promise<void>)[] = []
let running = 0

function startWaiting(): void {
  while (running < MAX_LOOKUPS_AT_ONCE) {
    const task = waiting.shift()
    if (task === undefined) return
    running += 1
    void task().finally(() => {
      running -= 1
      startWaiting()
    })
  }
}

function ask<T>(
  request: () => Promise<Lookup<T>>,
  done: (answer: Lookup<T>) => void,
): void {
  waiting.push(async () => {
    let answer: Lookup<T>
    try {
      answer = await request()
    } catch {
      answer = { ok: false }
    }
    done(answer)
  })
  startWaiting()
}

function withoutUnchecked<T extends { status: LookupStatus }>(
  entries: Record<string, T>,
): Record<string, T> {
  return Object.fromEntries(
    Object.entries(entries).filter(([, entry]) => entry.status !== 'unchecked'),
  )
}

export const useLookupStore = create<LookupState>()((set, get) => ({
  loinc: {},
  ucum: {},
  suggestions: {},

  checkGraph(graph) {
    const codes = new Set<string>()
    const units = new Set<string>()
    const state = get()
    for (const node of graph.nodes) {
      for (const code of node.codes ?? []) {
        if (code.system !== LOINC_SYSTEM) continue
        if (checkCodeFormat(code) !== null) continue
        if (state.loinc[code.code] === undefined) codes.add(code.code)
      }
      if (node.unit !== undefined && state.ucum[node.unit] === undefined) {
        units.add(node.unit)
      }
    }
    if (codes.size === 0 && units.size === 0) return

    set((s) => {
      const loinc = { ...s.loinc }
      const ucum = { ...s.ucum }
      for (const code of codes) loinc[code] = { status: 'pending' }
      for (const unit of units) ucum[unit] = { status: 'pending' }
      return { loinc, ucum }
    })

    for (const code of codes) {
      ask(
        () => client.lookupLoinc(code),
        (answer) => {
          const entry: LookupState['loinc'][string] = !answer.ok
            ? { status: 'unchecked' }
            : answer.value === null
              ? { status: 'unknown' }
              : { status: 'ok', item: answer.value }
          set((s) => ({ loinc: { ...s.loinc, [code]: entry } }))
        },
      )
    }
    for (const unit of units) {
      ask(
        () => client.isValidUcum(unit),
        (answer) => {
          const status: LookupStatus = !answer.ok
            ? 'unchecked'
            : answer.value
              ? 'ok'
              : 'unknown'
          set((s) => ({ ucum: { ...s.ucum, [unit]: { status } } }))
        },
      )
    }
  },

  suggestFor(name) {
    const key = name.trim()
    if (key === '') return
    if (get().suggestions[key] !== undefined) return
    set((s) => ({
      suggestions: {
        ...s.suggestions,
        [key]: { status: 'pending', items: [] },
      },
    }))
    ask(
      () => rankedSearch(key),
      (answer) => {
        const entry: LookupState['suggestions'][string] = answer.ok
          ? { status: 'ok', items: answer.value.slice(0, SUGGESTION_POOL) }
          : { status: 'unchecked', items: [] }
        set((s) => ({ suggestions: { ...s.suggestions, [key]: entry } }))
      },
    )
  },

  retryUnchecked() {
    set((s) => ({
      loinc: withoutUnchecked(s.loinc),
      ucum: withoutUnchecked(s.ucum),
      suggestions: withoutUnchecked(s.suggestions),
    }))
  },
}))

function okItem(
  code: NodeCode,
  state: Pick<LookupState, 'loinc'>,
): LoincItem | undefined {
  if (code.system !== LOINC_SYSTEM) return undefined
  const entry = state.loinc[code.code]
  return entry?.status === 'ok' ? entry.item : undefined
}

function codeWarnings(
  node: GNode,
  code: NodeCode,
  state: Pick<LookupState, 'loinc'>,
): string[] {
  if (code.system !== LOINC_SYSTEM) return []
  if (state.loinc[code.code]?.status === 'unknown') {
    return [`LOINC does not know the code "${code.code}" of "${node.name}".`]
  }
  const item = okItem(code, state)
  if (item === undefined) return []

  const messages: string[] = []
  const official = item.display.trim()
  if (official.startsWith('Deprecated')) {
    messages.push(
      `The LOINC code "${code.code}" of "${node.name}" is deprecated.`,
    )
  }
  if (code.display !== undefined && code.display.trim() !== official) {
    messages.push(
      `The label of LOINC code "${code.code}" on "${node.name}" differs from the official one ("${official}").`,
    )
  }
  const kind = loincKind(item.datatype)
  if (!kindFitsType(kind, node.varType)) {
    if (kind === 'numeric') {
      messages.push(
        `LOINC code "${code.code}" is a number, but "${node.name}" is ${node.varType}.`,
      )
    } else if (kind === 'coded') {
      messages.push(
        `LOINC code "${code.code}" is a choice from a list, but "${node.name}" is ${node.varType}.`,
      )
    }
  }
  return messages
}

function unitWarnings(
  node: GNode,
  state: Pick<LookupState, 'loinc' | 'ucum'>,
): string[] {
  const unit = node.unit
  if (unit === undefined) return []
  const status = state.ucum[unit]?.status
  if (status === 'unknown') {
    const suggestion = suggestUcum(unit)
    const hint = suggestion === null ? '' : ` Did you mean "${suggestion}"?`
    return [`The unit "${unit}" of "${node.name}" is not a UCUM unit.${hint}`]
  }
  if (status !== 'ok') return []

  const messages: string[] = []
  for (const code of node.codes ?? []) {
    const item = okItem(code, state)
    if (item === undefined || item.units.length === 0) continue
    if (item.units.includes(unit)) continue
    messages.push(
      `The unit "${unit}" of "${node.name}" is not one LOINC lists for code "${code.code}" (${item.units.join(', ')}).`,
    )
  }
  return messages
}

export function lookupWarnings(
  graph: Graph,
  state: Pick<LookupState, 'loinc' | 'ucum'>,
): Issue[] {
  const issues: Issue[] = []
  for (const node of graph.nodes) {
    const messages = [
      ...(node.codes ?? []).flatMap((code) => codeWarnings(node, code, state)),
      ...unitWarnings(node, state),
    ]
    for (const message of messages) issues.push({ message, nodeId: node.id })
  }
  return issues
}

export function codeStatus(
  node: GNode,
  code: NodeCode,
  state: Pick<LookupState, 'loinc'>,
): CodeStatus {
  if (checkCodeFormat(code) !== null) return 'warning'
  if (code.system !== LOINC_SYSTEM) return 'format-only'
  const entry = state.loinc[code.code]
  if (entry === undefined) return 'unchecked'
  if (codeWarnings(node, code, state).length > 0) return 'warning'
  return entry.status === 'unknown' ? 'warning' : entry.status
}
