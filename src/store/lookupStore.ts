import { create } from 'zustand'
import {
  isValidUcum,
  lookupLoinc,
  searchLoinc,
  searchUcum,
  type LoincItem,
  type TerminologyClient,
} from '@/lib/terminology'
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

export const useLookupStore = create<LookupState>()(() => ({
  loinc: {},
  ucum: {},
  suggestions: {},

  checkGraph() {},
  suggestFor() {},
  retryUnchecked() {},
}))

export function lookupWarnings(
  _graph: Graph,
  _state: Pick<LookupState, 'loinc' | 'ucum'>,
): Issue[] {
  return []
}

export function codeStatus(
  _node: GNode,
  _code: NodeCode,
  _state: Pick<LookupState, 'loinc'>,
): CodeStatus {
  return 'unchecked'
}
