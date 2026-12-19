export interface LoincItem {
  code: string
  display: string
  datatype: string | null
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
}

export const LOINC_SEARCH_URL =
  'https://clinicaltables.nlm.nih.gov/api/loinc_items/v3/search'
export const UCUM_SEARCH_URL =
  'https://clinicaltables.nlm.nih.gov/api/ucum/v3/search'
export const UCUM_VALID_URL =
  'https://ucum.nlm.nih.gov/ucum-service/v1/isValidUCUM/'
export const LOOKUP_TIMEOUT_MS = 8000

export function searchLoinc(
  _terms: string,
  _opts?: ClientOpts & { max?: number },
): Promise<Lookup<LoincItem[]>> {
  return Promise.resolve({ ok: false })
}

export function lookupLoinc(
  _code: string,
  _opts?: ClientOpts,
): Promise<Lookup<LoincItem | null>> {
  return Promise.resolve({ ok: false })
}

export function isValidUcum(
  _unit: string,
  _opts?: ClientOpts,
): Promise<Lookup<boolean>> {
  return Promise.resolve({ ok: false })
}

export function searchUcum(
  _terms: string,
  _opts?: ClientOpts & { max?: number },
): Promise<Lookup<UcumItem[]>> {
  return Promise.resolve({ ok: false })
}
