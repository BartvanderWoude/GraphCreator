export interface CommonCode {
  code: string
  display: string
  datatype: string | null
  unit: string | null
  si?: number
  us?: number
}

export interface CodeCandidate {
  code: string
  display: string
  datatype: string | null
  units: string[]
}

export const SUGGESTION_POOL = 12

export function searchWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')
}

export function matchCommon(
  _terms: string,
  _common: CommonCode[],
): CodeCandidate[] {
  return []
}

export function isNoise(_item: CodeCandidate): boolean {
  return false
}

export function closeness(_display: string, _words: string[]): number {
  return 0
}

export function rankCandidates(
  _terms: string,
  found: CodeCandidate[],
  _common: CommonCode[],
  _opts?: { keepNoise?: boolean },
): CodeCandidate[] {
  return found
}

export function unitFamily(_display: string): 'molar' | 'mass' | null {
  return null
}

export function orderForUnit(
  items: CodeCandidate[],
  _unit: string | undefined,
): CodeCandidate[] {
  return items
}
