import { typeFromScale, typeFromSynonyms, type CodeType } from '@/model/codes'

export interface LoincItem {
  code: string
  display: string
  type: CodeType
  units: string[]
}

export interface UcumItem {
  code: string
  name: string
}

export type Lookup<T> = { ok: true; value: T } | { ok: false }

export interface ClientOpts {
  fetchFn?: typeof fetch
  signal?: AbortSignal
}

export interface TerminologyClient {
  searchLoinc(
    terms: string,
    opts?: ClientOpts & { max?: number },
  ): Promise<Lookup<LoincItem[]>>
  lookupLoinc(
    code: string,
    opts?: ClientOpts,
  ): Promise<Lookup<LoincItem | null>>
  isValidUcum(unit: string, opts?: ClientOpts): Promise<Lookup<boolean>>
  searchUcum(
    terms: string,
    opts?: ClientOpts & { max?: number },
  ): Promise<Lookup<UcumItem[]>>
  lookupLoincTypes(
    codes: string[],
    opts?: ClientOpts,
  ): Promise<Lookup<Record<string, CodeType>>>
  lookupScale(code: string, opts?: ClientOpts): Promise<Lookup<CodeType>>
}

export const LOINC_SEARCH_URL =
  'https://clinicaltables.nlm.nih.gov/api/loinc_items/v3/search'
export const UCUM_SEARCH_URL =
  'https://clinicaltables.nlm.nih.gov/api/ucum/v3/search'
export const UCUM_VALID_URL =
  'https://ucum.nlm.nih.gov/ucum-service/v1/isValidUCUM/'
export const TX_LOOKUP_URL = 'https://tx.fhir.org/r4/CodeSystem/$lookup'
export const LOOKUP_TIMEOUT_MS = 8000
export const LOINC_SEARCH_MAX = 500

type Fetched = { ok: true; response: Response } | { ok: false }

interface RequestOptions {
  headers?: Record<string, string>
  statuses?: number[]
}

async function request(
  url: string,
  opts: ClientOpts = {},
  init: RequestOptions = {},
): Promise<Fetched> {
  const fetchFn = opts.fetchFn ?? globalThis.fetch
  const timeout = AbortSignal.timeout(LOOKUP_TIMEOUT_MS)
  const signal = opts.signal ? AbortSignal.any([opts.signal, timeout]) : timeout
  try {
    const response = await fetchFn(
      url,
      init.headers ? { signal, headers: init.headers } : { signal },
    )
    if (!(init.statuses ?? [200]).includes(response.status))
      return { ok: false }
    return { ok: true, response }
  } catch (error) {
    if (opts.signal?.aborted) throw error
    return { ok: false }
  }
}

async function requestJson(
  url: string,
  opts?: ClientOpts,
  init?: RequestOptions,
): Promise<Lookup<unknown>> {
  const fetched = await request(url, opts, init)
  if (!fetched.ok) return { ok: false }
  if (fetched.response.status !== 200) return { ok: true, value: null }
  try {
    return { ok: true, value: await fetched.response.json() }
  } catch (error) {
    if (opts?.signal?.aborted) throw error
    return { ok: false }
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

interface SearchBody {
  codes: string[]
  extra: Record<string, unknown> | null
  rows: [string, string][]
}

function parseSearchBody(body: unknown): SearchBody | null {
  if (!Array.isArray(body) || body.length < 4) return null
  const [total, codes, extra, rows] = body as unknown[]
  if (typeof total !== 'number') return null
  if (!Array.isArray(codes) || !Array.isArray(rows)) return null
  if (rows.length !== codes.length) return null
  if (extra !== null && extra !== undefined && !isRecord(extra)) return null
  if (!codes.every((code) => typeof code === 'string')) return null
  const pairs: [string, string][] = []
  for (const row of rows as unknown[]) {
    if (!Array.isArray(row)) return null
    const [code, name] = row as unknown[]
    if (typeof code !== 'string' || typeof name !== 'string') return null
    pairs.push([code, name])
  }
  return { codes: codes as string[], extra: extra ?? null, rows: pairs }
}

function entryAt(extra: SearchBody['extra'], key: string, index: number) {
  const list = extra?.[key]
  return Array.isArray(list) ? (list as unknown[])[index] : undefined
}

function flattenUnits(value: unknown): string[] {
  if (!Array.isArray(value)) return []
  const units: string[] = []
  for (const entry of value as unknown[]) {
    if (isRecord(entry) && typeof entry.unit === 'string') {
      units.push(entry.unit)
    }
  }
  return units
}

function synonymsAt(extra: SearchBody['extra'], index: number): string | null {
  const synonyms = entryAt(extra, 'RELATEDNAMES2', index)
  return typeof synonyms === 'string' ? synonyms : null
}

function parseLoincItems(
  body: unknown,
  withSynonyms: boolean,
): LoincItem[] | null {
  const parsed = parseSearchBody(body)
  if (!parsed) return null
  return parsed.rows.map(([code, display], index) => {
    return {
      code,
      display,
      type: withSynonyms
        ? typeFromSynonyms(synonymsAt(parsed.extra, index))
        : null,
      units: flattenUnits(entryAt(parsed.extra, 'units', index)),
    }
  })
}

function loincUrl(terms: string, max: number, exact: boolean): string {
  const params = new URLSearchParams({ terms })
  if (exact) params.set('sf', 'LOINC_NUM')
  else params.set('type', 'question')
  params.set('maxList', String(max))
  params.set('df', 'LOINC_NUM,LONG_COMMON_NAME')
  params.set('ef', exact ? 'RELATEDNAMES2,units' : 'units')
  return `${LOINC_SEARCH_URL}?${params.toString()}`
}

async function fetchLoinc(
  url: string,
  withSynonyms: boolean,
  opts?: ClientOpts,
): Promise<Lookup<LoincItem[]>> {
  const body = await requestJson(url, opts)
  if (!body.ok) return { ok: false }
  const items = parseLoincItems(body.value, withSynonyms)
  return items ? { ok: true, value: items } : { ok: false }
}

export function searchLoinc(
  terms: string,
  opts?: ClientOpts & { max?: number },
): Promise<Lookup<LoincItem[]>> {
  const max = Math.min(opts?.max ?? 7, LOINC_SEARCH_MAX)
  return fetchLoinc(loincUrl(terms, max, false), false, opts)
}

export async function lookupLoinc(
  code: string,
  opts?: ClientOpts,
): Promise<Lookup<LoincItem | null>> {
  const found = await fetchLoinc(loincUrl(code, 5, true), true, opts)
  if (!found.ok) return { ok: false }
  return {
    ok: true,
    value: found.value.find((item) => item.code === code) ?? null,
  }
}

export async function isValidUcum(
  unit: string,
  opts?: ClientOpts,
): Promise<Lookup<boolean>> {
  const fetched = await request(
    `${UCUM_VALID_URL}${encodeURIComponent(unit)}`,
    opts,
  )
  if (!fetched.ok) return { ok: false }
  let text: string
  try {
    text = (await fetched.response.text()).trim()
  } catch (error) {
    if (opts?.signal?.aborted) throw error
    return { ok: false }
  }
  if (text === 'true') return { ok: true, value: true }
  if (text === 'false') return { ok: true, value: false }
  return { ok: false }
}

export async function searchUcum(
  terms: string,
  opts?: ClientOpts & { max?: number },
): Promise<Lookup<UcumItem[]>> {
  const params = new URLSearchParams({ terms })
  params.set('maxList', String(opts?.max ?? 7))
  params.set('df', 'cs_code,name')
  const body = await requestJson(
    `${UCUM_SEARCH_URL}?${params.toString()}`,
    opts,
  )
  if (!body.ok) return { ok: false }
  const parsed = parseSearchBody(body.value)
  if (!parsed) return { ok: false }
  return {
    ok: true,
    value: parsed.rows.map(([code, name]) => ({ code, name })),
  }
}

export async function lookupLoincTypes(
  codes: string[],
  opts?: ClientOpts,
): Promise<Lookup<Record<string, CodeType>>> {
  if (codes.length === 0) return { ok: true, value: {} }
  const params = new URLSearchParams({ terms: '' })
  params.set('q', `LOINC_NUM:(${codes.join(' OR ')})`)
  params.set('maxList', String(codes.length))
  params.set('df', 'LOINC_NUM')
  params.set('ef', 'RELATEDNAMES2')
  const body = await requestJson(
    `${LOINC_SEARCH_URL}?${params.toString()}`,
    opts,
  )
  if (!body.ok) return { ok: false }
  if (!Array.isArray(body.value) || body.value.length < 3) return { ok: false }
  const [total, found, extra] = body.value as unknown[]
  if (typeof total !== 'number' || !Array.isArray(found)) return { ok: false }
  if (extra !== null && extra !== undefined && !isRecord(extra)) {
    return { ok: false }
  }
  if (!found.every((code) => typeof code === 'string')) return { ok: false }
  const types: Record<string, CodeType> = {}
  for (const [index, code] of (found as string[]).entries()) {
    types[code] = typeFromSynonyms(synonymsAt(extra ?? null, index))
  }
  return { ok: true, value: types }
}

function scaleFromParameters(body: unknown): string | null | undefined {
  if (!isRecord(body) || !Array.isArray(body.parameter)) return undefined
  for (const parameter of body.parameter as unknown[]) {
    if (!isRecord(parameter) || parameter.name !== 'property') continue
    if (!Array.isArray(parameter.part)) continue
    const parts = (parameter.part as unknown[]).filter(isRecord)
    const code = parts.find((part) => part.name === 'code')
    if (code?.valueCode !== 'SCALE_TYP') continue
    const description = parts.find((part) => part.name === 'description')
    return typeof description?.valueString === 'string'
      ? description.valueString
      : null
  }
  return null
}

export async function lookupScale(
  code: string,
  opts?: ClientOpts,
): Promise<Lookup<CodeType>> {
  const params = new URLSearchParams({
    system: 'http://loinc.org',
    code,
    property: 'SCALE_TYP',
  })
  const body = await requestJson(
    `${TX_LOOKUP_URL}?${params.toString()}`,
    opts,
    {
      headers: { Accept: 'application/fhir+json' },
      statuses: [200, 404],
    },
  )
  if (!body.ok) return { ok: false }
  if (body.value === null) return { ok: true, value: null }
  const scale = scaleFromParameters(body.value)
  if (scale === undefined) return { ok: false }
  return { ok: true, value: typeFromScale(scale) }
}
