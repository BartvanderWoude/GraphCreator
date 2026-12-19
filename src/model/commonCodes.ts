import type { CodeType } from '@/model/codes'

export interface CommonCode {
  code: string
  display: string
  type: CodeType
  unit: string | null
  si?: number
  us?: number
}

export interface CodeCandidate {
  code: string
  display: string
  type: CodeType
  units: string[]
}

export const SUGGESTION_POOL = 12
export const SHOWN_SUGGESTIONS = 4
export const PLAIN_NAME = 0.5

const NOISE =
  /deprecated|panel|value set|device|goal|narrative|\[phenx\]|hedis|codes to identify|note$/i
const UNIT_PART = /\[(Moles|Mass)\//

export function searchWords(text: string): string[] {
  return text
    .toLowerCase()
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word !== '')
}

function fitsWords(display: string, words: string[]): boolean {
  const names = searchWords(display)
  return words.every((word) => names.some((name) => name.startsWith(word)))
}

function candidate(entry: CommonCode): CodeCandidate {
  return {
    code: entry.code,
    display: entry.display,
    type: entry.type,
    units: entry.unit === null ? [] : [entry.unit],
  }
}

export function matchCommon(
  terms: string,
  common: CommonCode[],
): CodeCandidate[] {
  const words = searchWords(terms)
  if (words.length === 0) return []
  return common
    .filter((entry) => fitsWords(entry.display, words))
    .map(candidate)
}

export function isNoise(item: CodeCandidate): boolean {
  if (item.type === 'other') return true
  return NOISE.test(item.display.trim())
}

export function closeness(display: string, words: string[]): number {
  const names = searchWords(display)
  if (names.length === 0 || words.length === 0) return 0
  const hits = names.filter((name) =>
    words.some((word) => name.startsWith(word)),
  )
  return hits.length / names.length
}

function bestRank(entry: CommonCode | undefined): number {
  if (entry === undefined) return Infinity
  return Math.min(entry.si ?? Infinity, entry.us ?? Infinity)
}

function pairKey(display: string): string | null {
  return UNIT_PART.test(display) ? display.replace(UNIT_PART, '[*/') : null
}

export function unitFamily(display: string): 'molar' | 'mass' | null {
  const part = UNIT_PART.exec(display)
  if (part === null) return null
  return part[1] === 'Moles' ? 'molar' : 'mass'
}

function isPair(a: CodeCandidate, b: CodeCandidate): boolean {
  const key = pairKey(a.display)
  return (
    key !== null &&
    key === pairKey(b.display) &&
    unitFamily(a.display) !== unitFamily(b.display)
  )
}

function withPairsTogether(sorted: CodeCandidate[]): CodeCandidate[] {
  const placed = new Set<string>()
  const result: CodeCandidate[] = []
  for (const item of sorted) {
    if (placed.has(item.code)) continue
    const partner = sorted.find(
      (other) => !placed.has(other.code) && isPair(item, other),
    )
    placed.add(item.code)
    if (partner === undefined) {
      result.push(item)
      continue
    }
    placed.add(partner.code)
    if (unitFamily(item.display) === 'molar') result.push(item, partner)
    else result.push(partner, item)
  }
  return result
}

function withPlainName(
  items: CodeCandidate[],
  words: string[],
): CodeCandidate[] {
  const plain = (item: CodeCandidate) =>
    closeness(item.display, words) >= PLAIN_NAME
  if (items.slice(0, SHOWN_SUGGESTIONS).some(plain)) return items
  let best = -1
  for (let i = SHOWN_SUGGESTIONS; i < items.length; i += 1) {
    if (!plain(items[i])) continue
    if (
      best === -1 ||
      closeness(items[i].display, words) > closeness(items[best].display, words)
    )
      best = i
  }
  if (best === -1) return items
  const seat = SHOWN_SUGGESTIONS - 2
  const rest = items.filter((_, i) => i !== best)
  return [...rest.slice(0, seat), items[best], ...rest.slice(seat)]
}

export function rankCandidates(
  terms: string,
  found: CodeCandidate[],
  common: CommonCode[],
  opts?: { keepNoise?: boolean },
): CodeCandidate[] {
  const words = searchWords(terms)
  const byCode = new Map(common.map((entry) => [entry.code, entry]))
  const pool = new Map<string, CodeCandidate>()
  for (const item of found) {
    if (pool.has(item.code)) continue
    const entry = byCode.get(item.code)
    const unit = entry?.unit
    pool.set(item.code, {
      ...item,
      type: entry?.type ?? item.type,
      units: item.units.length === 0 && unit != null ? [unit] : item.units,
    })
  }
  for (const item of matchCommon(terms, common)) {
    if (!pool.has(item.code)) pool.set(item.code, item)
  }
  const rows = [...pool.values()].map((item, index) => ({
    item,
    index,
    noise: isNoise(item),
    rank: bestRank(byCode.get(item.code)),
    close: closeness(item.display, words),
  }))
  const kept = opts?.keepNoise ? rows : rows.filter((row) => !row.noise)
  kept.sort(
    (a, b) =>
      Number(a.noise) - Number(b.noise) ||
      Number(a.rank === Infinity) - Number(b.rank === Infinity) ||
      (a.rank === b.rank ? 0 : a.rank - b.rank) ||
      b.close - a.close ||
      a.item.display.length - b.item.display.length ||
      a.index - b.index,
  )
  const clean = withPlainName(
    withPairsTogether(kept.filter((row) => !row.noise).map((row) => row.item)),
    words,
  )
  return [...clean, ...kept.filter((row) => row.noise).map((row) => row.item)]
}

export function orderForUnit(
  items: CodeCandidate[],
  unit: string | undefined,
): CodeCandidate[] {
  if (unit === undefined) return items
  const result = [...items]
  for (let i = 0; i + 1 < result.length; i += 1) {
    const first = result[i]
    const second = result[i + 1]
    if (!isPair(first, second)) continue
    if (second.units[0] === unit && first.units[0] !== unit) {
      result[i] = second
      result[i + 1] = first
    }
    i += 1
  }
  return result
}
