import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { setCommonCodes } from '@/lib/commonLoinc'
import type { LoincItem, Lookup, TerminologyClient } from '@/lib/terminology'
import type { CommonCode } from '@/model/commonCodes'
import type { GNode, Graph, NodeCode } from '@/model/graph'
import {
  codeStatus,
  lookupWarnings,
  MAX_LOOKUPS_AT_ONCE,
  rankedSearch,
  setTerminologyClient,
  terminologyClient,
  useLookupStore,
  type LookupState,
} from './lookupStore'

const codesMock = vi.hoisted(() => ({
  checkCodeFormat: vi.fn<(code: NodeCode) => string | null>(() => null),
  suggestUcum: vi.fn<(text: string) => string | null>(() => null),
}))

vi.mock('@/model/codes', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/model/codes')>()),
  checkCodeFormat: codesMock.checkCodeFormat,
  suggestUcum: codesMock.suggestUcum,
}))

const store = () => useLookupStore.getState()
const initial = useLookupStore.getState()
const realClient = terminologyClient()

const HBA1C: LoincItem = {
  code: '4548-4',
  display: 'Hemoglobin A1c/Hemoglobin.total in Blood',
  type: 'quantitative',
  units: ['%'],
}

const SMOKING: LoincItem = {
  code: '72166-2',
  display: 'Tobacco smoking status',
  type: 'nominal',
  units: [],
}

function node(init: Partial<GNode> & { id: string; name: string }): GNode {
  return { role: 'other', pos: { x: 0, y: 0 }, ...init }
}

function graphOf(...nodes: GNode[]): Graph {
  return { nodes, edges: [] }
}

function loinc(code: string, display?: string): NodeCode {
  return display === undefined
    ? { system: 'loinc', code }
    : { system: 'loinc', code, display }
}

function fakeClient(over: Partial<TerminologyClient> = {}) {
  const client = {
    searchLoinc: vi.fn<TerminologyClient['searchLoinc']>(async () => ({
      ok: true,
      value: [],
    })),
    lookupLoinc: vi.fn<TerminologyClient['lookupLoinc']>(async () => ({
      ok: true,
      value: null,
    })),
    isValidUcum: vi.fn<TerminologyClient['isValidUcum']>(async () => ({
      ok: true,
      value: true,
    })),
    searchUcum: vi.fn<TerminologyClient['searchUcum']>(async () => ({
      ok: true,
      value: [],
    })),
    lookupLoincTypes: vi.fn<TerminologyClient['lookupLoincTypes']>(
      async () => ({ ok: true, value: {} }),
    ),
    lookupScale: vi.fn<TerminologyClient['lookupScale']>(async () => ({
      ok: true,
      value: null,
    })),
    ...over,
  }
  setTerminologyClient(client)
  return client
}

async function settle(): Promise<void> {
  for (let i = 0; i < 20; i += 1) await Promise.resolve()
}

function messages(
  graph: Graph,
  state: Pick<LookupState, 'loinc' | 'ucum'>,
): string[] {
  return lookupWarnings(graph, state).map((issue) => issue.message)
}

beforeEach(() => {
  useLookupStore.setState(initial, true)
  setCommonCodes([])
  codesMock.checkCodeFormat.mockReset().mockReturnValue(null)
  codesMock.suggestUcum.mockReset().mockReturnValue(null)
})

afterEach(() => {
  setTerminologyClient(realClient)
  setCommonCodes(null)
})

describe('lookupStore client', () => {
  it('returns the client set with setTerminologyClient', () => {
    const client = fakeClient()
    expect(terminologyClient()).toBe(client)
  })

  it('allows at most 4 lookups at once', () => {
    expect(MAX_LOOKUPS_AT_ONCE).toBe(4)
  })
})

describe('checkGraph', () => {
  it('stores what NLM answers for codes and units', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async (code: string) => ({
        ok: true as const,
        value: code === '4548-4' ? HBA1C : null,
      })),
      isValidUcum: vi.fn(async (unit: string) => ({
        ok: true as const,
        value: unit === '%',
      })),
    })
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')], unit: '%' }),
      node({ id: 'b', name: 'Age', codes: [loinc('1-1')], unit: 'years' }),
    )

    store().checkGraph(graph)
    expect(store().loinc).toEqual({
      '4548-4': { status: 'pending' },
      '1-1': { status: 'pending' },
    })
    expect(store().ucum).toEqual({
      '%': { status: 'pending' },
      years: { status: 'pending' },
    })

    await settle()
    expect(store().loinc).toEqual({
      '4548-4': { status: 'ok', item: HBA1C },
      '1-1': { status: 'unknown' },
    })
    expect(store().ucum).toEqual({
      '%': { status: 'ok' },
      years: { status: 'unknown' },
    })
    expect(client.lookupLoinc).toHaveBeenCalledTimes(2)
    expect(client.isValidUcum).toHaveBeenCalledTimes(2)
  })

  it('asks for a code and a unit once however often it runs', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async () => ({ ok: true as const, value: HBA1C })),
    })
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')], unit: '%' }),
      node({ id: 'b', name: 'Again', codes: [loinc('4548-4')], unit: '%' }),
    )

    store().checkGraph(graph)
    store().checkGraph(graph)
    await settle()
    store().checkGraph(graph)
    await settle()

    expect(client.lookupLoinc).toHaveBeenCalledTimes(1)
    expect(client.lookupLoinc).toHaveBeenCalledWith('4548-4')
    expect(client.isValidUcum).toHaveBeenCalledTimes(1)
    expect(client.isValidUcum).toHaveBeenCalledWith('%')
  })

  it('looks up only LOINC codes', async () => {
    const client = fakeClient()
    store().checkGraph(
      graphOf(
        node({
          id: 'a',
          name: 'Diabetes',
          codes: [
            { system: 'snomed', code: '44054006' },
            { system: 'icd-10-gm', code: 'E11' },
            { system: 'http://example.org/codes', code: 'X1' },
          ],
        }),
      ),
    )
    await settle()

    expect(client.lookupLoinc).not.toHaveBeenCalled()
    expect(store().loinc).toEqual({})
  })

  it('skips a LOINC code with a format problem', async () => {
    codesMock.checkCodeFormat.mockImplementation((code) =>
      code.code === '4548-5' ? 'has a wrong check digit' : null,
    )
    const client = fakeClient()
    store().checkGraph(
      graphOf(
        node({
          id: 'a',
          name: 'HbA1c',
          codes: [loinc('4548-5'), loinc('4548-4')],
        }),
      ),
    )
    await settle()

    expect(client.lookupLoinc).toHaveBeenCalledTimes(1)
    expect(client.lookupLoinc).toHaveBeenCalledWith('4548-4')
    expect(store().loinc['4548-5']).toBeUndefined()
  })

  it('marks a code and a unit unchecked when NLM cannot be asked', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async () => ({ ok: false as const })),
      isValidUcum: vi.fn(async () => ({ ok: false as const })),
    })
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')], unit: '%' }),
    )

    store().checkGraph(graph)
    await settle()
    expect(store().loinc).toEqual({ '4548-4': { status: 'unchecked' } })
    expect(store().ucum).toEqual({ '%': { status: 'unchecked' } })

    store().checkGraph(graph)
    await settle()
    expect(client.lookupLoinc).toHaveBeenCalledTimes(1)
    expect(client.isValidUcum).toHaveBeenCalledTimes(1)
  })

  it('asks again for unchecked entries after retryUnchecked', async () => {
    let online = false
    const client = fakeClient({
      lookupLoinc: vi.fn(async (): Promise<Lookup<LoincItem | null>> =>
        online ? { ok: true, value: HBA1C } : { ok: false },
      ),
      isValidUcum: vi.fn(async (): Promise<Lookup<boolean>> =>
        online ? { ok: true, value: true } : { ok: false },
      ),
    })
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')], unit: '%' }),
    )

    store().checkGraph(graph)
    await settle()
    online = true
    store().retryUnchecked()
    expect(client.lookupLoinc).toHaveBeenCalledTimes(1)

    store().checkGraph(graph)
    await settle()
    expect(client.lookupLoinc).toHaveBeenCalledTimes(2)
    expect(client.isValidUcum).toHaveBeenCalledTimes(2)
    expect(store().loinc).toEqual({ '4548-4': { status: 'ok', item: HBA1C } })
    expect(store().ucum).toEqual({ '%': { status: 'ok' } })
  })

  it('keeps answered entries on retryUnchecked', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async () => ({ ok: true as const, value: HBA1C })),
    })
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')], unit: '%' }),
    )

    store().checkGraph(graph)
    await settle()
    store().retryUnchecked()
    store().checkGraph(graph)
    await settle()

    expect(client.lookupLoinc).toHaveBeenCalledTimes(1)
    expect(client.isValidUcum).toHaveBeenCalledTimes(1)
  })

  it('marks an entry unchecked when the client rejects', async () => {
    fakeClient({
      lookupLoinc: vi.fn(async () => {
        throw new Error('aborted')
      }),
    })
    store().checkGraph(
      graphOf(node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')] })),
    )
    await settle()

    expect(store().loinc).toEqual({ '4548-4': { status: 'unchecked' } })
  })

  it('never has more than 4 requests out', async () => {
    let out = 0
    let most = 0
    const release: (() => void)[] = []
    const hold = <T>(answer: Lookup<T>): Promise<Lookup<T>> => {
      out += 1
      most = Math.max(most, out)
      return new Promise((resolve) => {
        release.push(() => {
          out -= 1
          resolve(answer)
        })
      })
    }
    const client = fakeClient({
      lookupLoinc: vi.fn(() =>
        hold<LoincItem | null>({ ok: true, value: null }),
      ),
      isValidUcum: vi.fn(() => hold({ ok: true, value: true })),
      searchLoinc: vi.fn(() => hold<LoincItem[]>({ ok: true, value: [] })),
    })
    const nodes = Array.from({ length: 6 }, (_, i) =>
      node({
        id: `n${i}`,
        name: `Node ${i}`,
        codes: [loinc(`${i}-0`)],
        unit: `u${i}`,
      }),
    )

    store().checkGraph(graphOf(...nodes))
    store().suggestFor('HbA1c')
    await settle()
    expect(out).toBe(MAX_LOOKUPS_AT_ONCE)
    expect(Object.keys(store().loinc)).toHaveLength(6)

    let answered = 0
    while (release.length > 0) {
      release.shift()?.()
      answered += 1
      await settle()
      expect(out).toBeLessThanOrEqual(MAX_LOOKUPS_AT_ONCE)
    }

    expect(answered).toBe(13)
    expect(most).toBe(MAX_LOOKUPS_AT_ONCE)
    expect(client.lookupLoinc).toHaveBeenCalledTimes(6)
    expect(client.isValidUcum).toHaveBeenCalledTimes(6)
    expect(client.searchLoinc).toHaveBeenCalledTimes(1)
    expect(
      Object.values(store().loinc).every((entry) => entry.status === 'unknown'),
    ).toBe(true)
    expect(
      Object.values(store().ucum).every((entry) => entry.status === 'ok'),
    ).toBe(true)
  })
})

describe('suggestFor', () => {
  it('searches LOINC once per trimmed name and keeps the ranked results', async () => {
    const client = fakeClient({
      searchLoinc: vi.fn(async () => ({
        ok: true as const,
        value: [HBA1C, SMOKING],
      })),
    })

    store().suggestFor('  HbA1c ')
    expect(store().suggestions).toEqual({
      HbA1c: { status: 'pending', items: [] },
    })
    store().suggestFor('HbA1c')
    await settle()
    store().suggestFor('HbA1c')
    await settle()

    expect(client.searchLoinc).toHaveBeenCalledTimes(1)
    expect(client.searchLoinc).toHaveBeenCalledWith('HbA1c', {
      max: 500,
      signal: undefined,
    })
    expect(store().suggestions).toEqual({
      HbA1c: { status: 'ok', items: [SMOKING, HBA1C] },
    })
  })

  it('ignores an empty name', async () => {
    const client = fakeClient()
    store().suggestFor('   ')
    await settle()

    expect(client.searchLoinc).not.toHaveBeenCalled()
    expect(store().suggestions).toEqual({})
  })

  it('is unchecked when NLM cannot be asked and asks again after a retry', async () => {
    const client = fakeClient({
      searchLoinc: vi.fn(async () => ({ ok: false as const })),
    })

    store().suggestFor('HbA1c')
    await settle()
    expect(store().suggestions).toEqual({
      HbA1c: { status: 'unchecked', items: [] },
    })

    store().suggestFor('HbA1c')
    await settle()
    expect(client.searchLoinc).toHaveBeenCalledTimes(1)

    store().retryUnchecked()
    store().suggestFor('HbA1c')
    await settle()
    expect(client.searchLoinc).toHaveBeenCalledTimes(2)
  })
})

describe('ranked suggestions', () => {
  const MOLAR: CommonCode = {
    code: '14682-9',
    display: 'Creatinine [Moles/volume] in Serum or Plasma',
    type: 'quantitative',
    unit: 'umol/L',
    si: 1,
  }
  const MASS: CommonCode = {
    code: '2160-0',
    display: 'Creatinine [Mass/volume] in Serum or Plasma',
    type: 'quantitative',
    unit: 'mg/dL',
    us: 1,
  }
  const other = (index: number): LoincItem => ({
    code: `${1000 + index}-0`,
    display: `Creatinine in Fluid ${index}`,
    type: 'quantitative',
    units: [],
  })

  it('puts common codes first and keeps a pool of 12', async () => {
    setCommonCodes([MOLAR, MASS])
    fakeClient({
      searchLoinc: vi.fn(async () => ({
        ok: true as const,
        value: [
          ...Array.from({ length: 20 }, (_, i) => other(i)),
          {
            code: '2160-0',
            display: MASS.display,
            type: 'quantitative' as const,
            units: [],
          },
        ],
      })),
    })

    store().suggestFor('creatinine')
    await settle()
    const items = store().suggestions.creatinine.items
    expect(items).toHaveLength(12)
    expect(items.slice(0, 2).map((item) => item.code)).toEqual([
      '14682-9',
      '2160-0',
    ])
    expect(items[1].units).toEqual(['mg/dL'])
  })

  it('suggests from the common list when NLM cannot be asked', async () => {
    setCommonCodes([MOLAR, MASS])
    fakeClient({ searchLoinc: vi.fn(async () => ({ ok: false as const })) })

    store().suggestFor('creatinine')
    await settle()
    expect(store().suggestions.creatinine.status).toBe('ok')
    expect(
      store().suggestions.creatinine.items.map((item) => item.code),
    ).toEqual(['14682-9', '2160-0'])
  })

  it('rankedSearch drops noise unless asked to keep it', async () => {
    const gone: LoincItem = {
      code: '55454-3',
      display: 'Deprecated Hemoglobin A1c in Blood',
      type: 'quantitative',
      units: [],
    }
    fakeClient({
      searchLoinc: vi.fn(async () => ({
        ok: true as const,
        value: [gone, HBA1C],
      })),
    })

    expect(await rankedSearch('HbA1c')).toEqual({ ok: true, value: [HBA1C] })
    expect(await rankedSearch('HbA1c', { keepNoise: true })).toEqual({
      ok: true,
      value: [HBA1C, gone],
    })
  })

  it('rankedSearch fails when NLM fails and the list has nothing', async () => {
    fakeClient({ searchLoinc: vi.fn(async () => ({ ok: false as const })) })
    expect(await rankedSearch('zzz')).toEqual({ ok: false })
  })
})

describe('code types', () => {
  const found = (code: string, display: string): LoincItem => ({
    code,
    display,
    type: null,
    units: [],
  })
  const SYSTOLIC = found('8480-6', 'Systolic blood pressure')
  const DIPSTICK = found('20454-5', 'Protein [Presence] in Urine by Test strip')
  const PH = found('2756-5', 'pH of Urine')
  const REPORT = found('11506-3', 'Progress report')

  const searching = (...items: LoincItem[]) =>
    vi.fn<TerminologyClient['searchLoinc']>(async () => ({
      ok: true,
      value: items,
    }))

  const quantitativeTypes = () =>
    vi.fn<TerminologyClient['lookupLoincTypes']>(async (codes) => ({
      ok: true,
      value: Object.fromEntries(codes.map((code) => [code, 'quantitative'])),
    }))

  it('takes the common list first, then the synonyms, then tx.fhir.org', async () => {
    setCommonCodes([
      {
        code: '20454-5',
        display: DIPSTICK.display,
        type: 'ordinal',
        unit: null,
        si: 98,
      },
    ])
    const client = fakeClient({
      searchLoinc: searching(SYSTOLIC, DIPSTICK, PH),
      lookupLoincTypes: vi.fn(async () => ({
        ok: true as const,
        value: { '8480-6': 'quantitative' as const, '2756-5': null },
      })),
      lookupScale: vi.fn(async () => ({
        ok: true as const,
        value: 'quantitative' as const,
      })),
    })

    const answer = await rankedSearch('urine', { pool: 12, keepNoise: true })
    expect(
      answer.ok && answer.value.map((item) => [item.code, item.type]),
    ).toEqual([
      ['20454-5', 'ordinal'],
      ['2756-5', 'quantitative'],
      ['8480-6', 'quantitative'],
    ])
    expect(client.lookupLoincTypes).toHaveBeenCalledTimes(1)
    expect(client.lookupLoincTypes).toHaveBeenCalledWith(['2756-5', '8480-6'], {
      signal: undefined,
    })
    expect(client.lookupScale).toHaveBeenCalledTimes(1)
    expect(client.lookupScale).toHaveBeenCalledWith('2756-5', {
      signal: undefined,
    })
  })

  it('asks for types only within the pool, in one request', async () => {
    const items = Array.from({ length: 30 }, (_, i) =>
      found(`${1000 + i}-0`, `Urine test ${i}`),
    )
    const allQuantitative = quantitativeTypes()
    const client = fakeClient({
      searchLoinc: searching(...items),
      lookupLoincTypes: allQuantitative,
    })

    const answer = await rankedSearch('urine', { pool: 25 })
    expect(answer.ok && answer.value).toHaveLength(25)
    expect(client.lookupLoincTypes).toHaveBeenCalledTimes(1)
    expect(allQuantitative.mock.calls[0][0]).toHaveLength(25)
    expect(client.lookupScale).not.toHaveBeenCalled()
  })

  it('sends no type request when every candidate has a type', async () => {
    const client = fakeClient({ searchLoinc: searching(HBA1C, SMOKING) })
    await rankedSearch('HbA1c', { pool: 12 })
    expect(client.lookupLoincTypes).not.toHaveBeenCalled()
    expect(client.lookupScale).not.toHaveBeenCalled()
  })

  it('fills no types without a pool', async () => {
    const client = fakeClient({ searchLoinc: searching(SYSTOLIC) })
    expect(await rankedSearch('systolic')).toEqual({
      ok: true,
      value: [SYSTOLIC],
    })
    expect(client.lookupLoincTypes).not.toHaveBeenCalled()
  })

  it('asks tx.fhir.org at most 4 at a time', async () => {
    const items = Array.from({ length: 10 }, (_, i) =>
      found(`${2000 + i}-0`, `Urine test ${i}`),
    )
    let out = 0
    let most = 0
    const client = fakeClient({
      searchLoinc: searching(...items),
      lookupScale: vi.fn(async () => {
        out += 1
        most = Math.max(most, out)
        await settle()
        out -= 1
        return { ok: true as const, value: 'ordinal' as const }
      }),
    })

    const answer = await rankedSearch('urine', { pool: 12 })
    expect(client.lookupScale).toHaveBeenCalledTimes(10)
    expect(most).toBe(MAX_LOOKUPS_AT_ONCE)
    expect(
      answer.ok && answer.value.every((item) => item.type === 'ordinal'),
    ).toBe(true)
  })

  it('drops codes of type other, or sorts them last when noise is kept', async () => {
    fakeClient({
      searchLoinc: searching(REPORT, SYSTOLIC),
      lookupLoincTypes: vi.fn(async () => ({
        ok: true as const,
        value: {
          '11506-3': 'other' as const,
          '8480-6': 'quantitative' as const,
        },
      })),
    })

    const dropped = await rankedSearch('report', { pool: 12 })
    expect(dropped.ok && dropped.value.map((item) => item.code)).toEqual([
      '8480-6',
    ])
    const kept = await rankedSearch('report', { pool: 12, keepNoise: true })
    expect(kept.ok && kept.value.map((item) => item.code)).toEqual([
      '8480-6',
      '11506-3',
    ])
  })

  it('leaves the type null when the type requests fail', async () => {
    fakeClient({
      searchLoinc: searching(SYSTOLIC, PH),
      lookupLoincTypes: vi.fn(async () => ({ ok: false as const })),
      lookupScale: vi.fn(async (code: string) => {
        if (code === PH.code) throw new Error('down')
        return { ok: false as const }
      }),
    })

    const answer = await rankedSearch('urine', { pool: 12 })
    expect(answer.ok && answer.value).toEqual([PH, SYSTOLIC])
  })

  it('passes the abort of a search on', async () => {
    const controller = new AbortController()
    fakeClient({
      searchLoinc: searching(SYSTOLIC),
      lookupLoincTypes: vi.fn(async () => {
        controller.abort()
        throw new DOMException('aborted', 'AbortError')
      }),
    })
    await expect(
      rankedSearch('systolic', { pool: 12, signal: controller.signal }),
    ).rejects.toThrow('aborted')
  })

  it('suggestFor fills the types of a pool of 12', async () => {
    const items = Array.from({ length: 20 }, (_, i) =>
      found(`${3000 + i}-0`, `Systolic test ${i}`),
    )
    const allQuantitative = quantitativeTypes()
    fakeClient({
      searchLoinc: searching(...items),
      lookupLoincTypes: allQuantitative,
    })

    store().suggestFor('systolic')
    await settle()
    await settle()
    const items12 = store().suggestions.systolic.items
    expect(items12).toHaveLength(12)
    expect(items12.every((item) => item.type === 'quantitative')).toBe(true)
    expect(allQuantitative.mock.calls[0][0]).toHaveLength(12)
  })

  it('checkGraph asks tx.fhir.org once when the synonyms name no type', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async () => ({ ok: true as const, value: PH })),
      lookupScale: vi.fn(async () => ({
        ok: true as const,
        value: 'quantitative' as const,
      })),
    })
    const graph = graphOf(
      node({
        id: 'a',
        name: 'Urine pH',
        type: 'nominal',
        codes: [loinc('2756-5')],
      }),
    )

    store().checkGraph(graph)
    await settle()
    store().checkGraph(graph)
    await settle()

    expect(client.lookupScale).toHaveBeenCalledTimes(1)
    expect(client.lookupScale).toHaveBeenCalledWith('2756-5')
    expect(store().loinc['2756-5']).toEqual({
      status: 'ok',
      item: { ...PH, type: 'quantitative' },
    })
    expect(messages(graph, store())).toEqual([
      'LOINC code "2756-5" is quantitative, but "Urine pH" is nominal.',
    ])
  })

  it('checkGraph does not ask tx.fhir.org when the synonyms give the type', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async () => ({
        ok: true as const,
        value: { ...SYSTOLIC, type: 'quantitative' as const },
      })),
    })
    store().checkGraph(
      graphOf(node({ id: 'a', name: 'BP', codes: [loinc('8480-6')] })),
    )
    await settle()
    expect(client.lookupScale).not.toHaveBeenCalled()
  })

  it('checkGraph keeps the type null and warns about nothing when tx.fhir.org fails', async () => {
    const client = fakeClient({
      lookupLoinc: vi.fn(async () => ({ ok: true as const, value: PH })),
      lookupScale: vi.fn(async () => ({ ok: false as const })),
    })
    const graph = graphOf(
      node({
        id: 'a',
        name: 'Urine pH',
        type: 'nominal',
        codes: [loinc('2756-5')],
      }),
    )

    store().checkGraph(graph)
    await settle()
    store().retryUnchecked()
    store().checkGraph(graph)
    await settle()

    expect(client.lookupScale).toHaveBeenCalledTimes(1)
    expect(store().loinc['2756-5']).toEqual({ status: 'ok', item: PH })
    expect(messages(graph, store())).toEqual([])
  })

  it('checkGraph sends the tx.fhir.org request through the queue of 4', async () => {
    let out = 0
    let most = 0
    const release: (() => void)[] = []
    const hold = <T>(answer: Lookup<T>): Promise<Lookup<T>> => {
      out += 1
      most = Math.max(most, out)
      return new Promise((resolve) => {
        release.push(() => {
          out -= 1
          resolve(answer)
        })
      })
    }
    const client = fakeClient({
      lookupLoinc: vi.fn((code: string) =>
        hold<LoincItem | null>({ ok: true, value: { ...PH, code } }),
      ),
      lookupScale: vi.fn(() =>
        hold<'quantitative'>({ ok: true, value: 'quantitative' }),
      ),
    })
    const nodes = Array.from({ length: 6 }, (_, i) =>
      node({ id: `n${i}`, name: `Node ${i}`, codes: [loinc(`${i}-0`)] }),
    )

    store().checkGraph(graphOf(...nodes))
    await settle()
    while (release.length > 0) {
      release.shift()?.()
      await settle()
      expect(out).toBeLessThanOrEqual(MAX_LOOKUPS_AT_ONCE)
    }

    expect(most).toBe(MAX_LOOKUPS_AT_ONCE)
    expect(client.lookupScale).toHaveBeenCalledTimes(6)
    expect(
      Object.values(store().loinc).every(
        (entry) => entry.item?.type === 'quantitative',
      ),
    ).toBe(true)
  })
})

describe('lookupWarnings', () => {
  const okState = (
    item: LoincItem,
    ucum: LookupState['ucum'] = {},
  ): Pick<LookupState, 'loinc' | 'ucum'> => ({
    loinc: { [item.code]: { status: 'ok', item } },
    ucum,
  })

  it('gives nothing for a graph whose codes and units are fine', () => {
    const graph = graphOf(
      node({
        id: 'a',
        name: 'HbA1c',
        type: 'quantitative',
        subtype: 'continuous',
        codes: [loinc('4548-4', ' Hemoglobin A1c/Hemoglobin.total in Blood ')],
        unit: '%',
      }),
      node({ id: 'b', name: 'Untyped', codes: [loinc('72166-2')] }),
    )
    expect(
      lookupWarnings(graph, {
        loinc: {
          '4548-4': { status: 'ok', item: HBA1C },
          '72166-2': { status: 'ok', item: SMOKING },
        },
        ucum: { '%': { status: 'ok' } },
      }),
    ).toEqual([])
  })

  it('warns about a LOINC code NLM does not know', () => {
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('1-1', 'Something')] }),
    )
    expect(
      lookupWarnings(graph, {
        loinc: { '1-1': { status: 'unknown' } },
        ucum: {},
      }),
    ).toEqual([
      {
        message: 'LOINC does not know the code "1-1" of "HbA1c".',
        nodeId: 'a',
      },
    ])
  })

  it('warns about a deprecated LOINC code', () => {
    const item: LoincItem = {
      code: '4637-5',
      display: 'Deprecated Hemoglobin A1c in Blood',
      type: null,
      units: [],
    }
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4637-5')] }),
    )
    expect(lookupWarnings(graph, okState(item))).toEqual([
      {
        message: 'The LOINC code "4637-5" of "HbA1c" is deprecated.',
        nodeId: 'a',
      },
    ])
  })

  it('warns when the label differs from the official one', () => {
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4', 'HbA1c')] }),
    )
    expect(lookupWarnings(graph, okState(HBA1C))).toEqual([
      {
        message:
          'The label of LOINC code "4548-4" on "HbA1c" differs from the official one ("Hemoglobin A1c/Hemoglobin.total in Blood").',
        nodeId: 'a',
      },
    ])
  })

  it.each(['ordinal', 'nominal'] as const)(
    'warns when a quantitative LOINC code is on a %s node',
    (type) => {
      const graph = graphOf(
        node({ id: 'a', name: 'HbA1c', type, codes: [loinc('4548-4')] }),
      )
      expect(lookupWarnings(graph, okState(HBA1C))).toEqual([
        {
          message: `LOINC code "4548-4" is quantitative, but "HbA1c" is ${type}.`,
          nodeId: 'a',
        },
      ])
    },
  )

  it.each(['quantitative', 'ordinal'] as const)(
    'warns when a nominal LOINC code is on a %s node',
    (type) => {
      const graph = graphOf(
        node({ id: 'a', name: 'Smoking', type, codes: [loinc('72166-2')] }),
      )
      expect(lookupWarnings(graph, okState(SMOKING))).toEqual([
        {
          message: `LOINC code "72166-2" is nominal, but "Smoking" is ${type}.`,
          nodeId: 'a',
        },
      ])
    },
  )

  it('gives no type warning when the types agree or one is unknown', () => {
    const typed = (type?: 'quantitative' | 'nominal') =>
      graphOf(node({ id: 'a', name: 'HbA1c', type, codes: [loinc('4548-4')] }))
    expect(lookupWarnings(typed('quantitative'), okState(HBA1C))).toEqual([])
    expect(lookupWarnings(typed(), okState(HBA1C))).toEqual([])
    expect(
      lookupWarnings(typed('nominal'), okState({ ...HBA1C, type: null })),
    ).toEqual([])
  })

  it('warns about a LOINC code that is text or a document, whatever the type', () => {
    const report: LoincItem = {
      code: '11506-3',
      display: 'Progress note',
      type: 'other',
      units: [],
    }
    for (const type of [undefined, 'quantitative', 'nominal'] as const) {
      const graph = graphOf(
        node({ id: 'a', name: 'Notes', type, codes: [loinc('11506-3')] }),
      )
      expect(lookupWarnings(graph, okState(report))).toEqual([
        {
          message:
            'LOINC code "11506-3" of "Notes" is text or a document, not a variable.',
          nodeId: 'a',
        },
      ])
    }
  })

  it('warns about a unit that is not a UCUM unit', () => {
    const graph = graphOf(
      node({
        id: 'a',
        name: 'Age',
        type: 'quantitative',
        subtype: 'continuous',
        unit: 'years',
      }),
    )
    const state = { loinc: {}, ucum: { years: { status: 'unknown' as const } } }
    expect(lookupWarnings(graph, state)).toEqual([
      { message: 'The unit "years" of "Age" is not a UCUM unit.', nodeId: 'a' },
    ])
  })

  it('adds the UCUM suggestion to the unit warning', () => {
    codesMock.suggestUcum.mockImplementation((text) =>
      text === 'years' ? 'a' : null,
    )
    const graph = graphOf(
      node({
        id: 'a',
        name: 'Age',
        type: 'quantitative',
        subtype: 'continuous',
        unit: 'years',
      }),
    )
    const state = { loinc: {}, ucum: { years: { status: 'unknown' as const } } }
    expect(messages(graph, state)).toEqual([
      'The unit "years" of "Age" is not a UCUM unit. Did you mean "a"?',
    ])
  })

  it('warns when the unit is not one LOINC lists for the code', () => {
    const item: LoincItem = { ...HBA1C, units: ['%', 'mmol/mol'] }
    const graph = graphOf(
      node({
        id: 'a',
        name: 'HbA1c',
        type: 'quantitative',
        subtype: 'continuous',
        codes: [loinc('4548-4')],
        unit: 'g',
      }),
    )
    expect(
      lookupWarnings(graph, okState(item, { g: { status: 'ok' } })),
    ).toEqual([
      {
        message:
          'The unit "g" of "HbA1c" is not one LOINC lists for code "4548-4" (%, mmol/mol).',
        nodeId: 'a',
      },
    ])
  })

  it('does not compare units when LOINC lists none or the unit is not ok', () => {
    const base = {
      id: 'a',
      name: 'HbA1c',
      type: 'quantitative' as const,
      codes: [loinc('4548-4')],
      unit: 'g',
    }
    const graph = graphOf(node(base))
    expect(
      lookupWarnings(
        graph,
        okState({ ...HBA1C, units: [] }, { g: { status: 'ok' } }),
      ),
    ).toEqual([])
    expect(
      lookupWarnings(graph, okState(HBA1C, { g: { status: 'pending' } })),
    ).toEqual([])
    expect(
      messages(graph, okState(HBA1C, { g: { status: 'unknown' } })),
    ).toEqual(['The unit "g" of "HbA1c" is not a UCUM unit.'])
  })

  it.each(['pending', 'unchecked'] as const)(
    'gives no warning for %s entries',
    (status) => {
      const graph = graphOf(
        node({
          id: 'a',
          name: 'HbA1c',
          type: 'nominal',
          codes: [loinc('4548-4', 'Other label')],
          unit: 'years',
        }),
      )
      expect(
        lookupWarnings(graph, {
          loinc: { '4548-4': { status } },
          ucum: { years: { status } },
        }),
      ).toEqual([])
    },
  )

  it('gives no warning for entries that are not in the cache', () => {
    const graph = graphOf(
      node({ id: 'a', name: 'HbA1c', codes: [loinc('4548-4')], unit: '%' }),
    )
    expect(lookupWarnings(graph, { loinc: {}, ucum: {} })).toEqual([])
  })

  it('ignores codes of other systems', () => {
    const graph = graphOf(
      node({
        id: 'a',
        name: 'HbA1c',
        codes: [{ system: 'snomed', code: '4548-4', display: 'Other' }],
      }),
    )
    expect(
      lookupWarnings(graph, {
        loinc: { '4548-4': { status: 'unknown' } },
        ucum: {},
      }),
    ).toEqual([])
  })

  it('lists the warnings of every node with its id', () => {
    const graph = graphOf(
      node({
        id: 'a',
        name: 'HbA1c',
        type: 'ordinal',
        codes: [loinc('4548-4', 'HbA1c'), loinc('1-1')],
      }),
      node({
        id: 'b',
        name: 'Age',
        type: 'quantitative',
        subtype: 'continuous',
        unit: 'years',
      }),
    )
    expect(
      lookupWarnings(graph, {
        loinc: {
          '4548-4': { status: 'ok', item: HBA1C },
          '1-1': { status: 'unknown' },
        },
        ucum: { years: { status: 'unknown' } },
      }),
    ).toEqual([
      {
        message:
          'The label of LOINC code "4548-4" on "HbA1c" differs from the official one ("Hemoglobin A1c/Hemoglobin.total in Blood").',
        nodeId: 'a',
      },
      {
        message: 'LOINC code "4548-4" is quantitative, but "HbA1c" is ordinal.',
        nodeId: 'a',
      },
      {
        message: 'LOINC does not know the code "1-1" of "HbA1c".',
        nodeId: 'a',
      },
      { message: 'The unit "years" of "Age" is not a UCUM unit.', nodeId: 'b' },
    ])
  })
})

describe('codeStatus', () => {
  const hba1c = node({
    id: 'a',
    name: 'HbA1c',
    type: 'quantitative',
    subtype: 'continuous',
    codes: [loinc('4548-4')],
  })

  it('is format-only for every system except LOINC', () => {
    for (const system of [
      'snomed',
      'icd-10-gm',
      'icd-10',
      'atc',
      'atc-de',
      'http://example.org/codes',
    ]) {
      expect(codeStatus(hba1c, { system, code: 'X' }, { loinc: {} })).toBe(
        'format-only',
      )
    }
  })

  it('is warning for a format problem in any system', () => {
    codesMock.checkCodeFormat.mockReturnValue('has a wrong check digit')
    expect(
      codeStatus(hba1c, { system: 'snomed', code: '44054007' }, { loinc: {} }),
    ).toBe('warning')
    expect(
      codeStatus(hba1c, loinc('4548-5'), {
        loinc: { '4548-5': { status: 'ok', item: HBA1C } },
      }),
    ).toBe('warning')
  })

  it('is ok for a known LOINC code without warnings', () => {
    expect(
      codeStatus(hba1c, loinc('4548-4'), {
        loinc: { '4548-4': { status: 'ok', item: HBA1C } },
      }),
    ).toBe('ok')
  })

  it('is warning for a LOINC code with a lookup warning', () => {
    expect(
      codeStatus(hba1c, loinc('1-1'), {
        loinc: { '1-1': { status: 'unknown' } },
      }),
    ).toBe('warning')
    expect(
      codeStatus(hba1c, loinc('4548-4', 'HbA1c'), {
        loinc: { '4548-4': { status: 'ok', item: HBA1C } },
      }),
    ).toBe('warning')
    expect(
      codeStatus({ ...hba1c, type: 'nominal' }, loinc('4548-4'), {
        loinc: { '4548-4': { status: 'ok', item: HBA1C } },
      }),
    ).toBe('warning')
    expect(
      codeStatus(hba1c, loinc('4548-4'), {
        loinc: {
          '4548-4': {
            status: 'ok',
            item: { ...HBA1C, display: 'Deprecated HbA1c' },
          },
        },
      }),
    ).toBe('warning')
  })

  it('is pending while the request is out', () => {
    expect(
      codeStatus(hba1c, loinc('4548-4'), {
        loinc: { '4548-4': { status: 'pending' } },
      }),
    ).toBe('pending')
  })

  it('is unchecked when NLM could not be asked or was not asked yet', () => {
    expect(
      codeStatus(hba1c, loinc('4548-4'), {
        loinc: { '4548-4': { status: 'unchecked' } },
      }),
    ).toBe('unchecked')
    expect(codeStatus(hba1c, loinc('4548-4'), { loinc: {} })).toBe('unchecked')
  })
})
