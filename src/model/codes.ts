import type { NodeCode } from './graph'
import { CODE_SYSTEMS, type CodeSystem, type NodeType } from './schema'

export const SYSTEM_URIS: Record<CodeSystem, string> = {
  loinc: 'http://loinc.org',
  snomed: 'http://snomed.info/sct',
  'icd-10-gm': 'http://fhir.de/CodeSystem/bfarm/icd-10-gm',
  'icd-10': 'http://hl7.org/fhir/sid/icd-10',
  atc: 'http://www.whocc.no/atc',
  'atc-de': 'http://fhir.de/CodeSystem/bfarm/atc',
}

export const SYSTEM_LABELS: Record<CodeSystem, string> = {
  loinc: 'LOINC',
  snomed: 'SNOMED CT',
  'icd-10-gm': 'ICD-10-GM',
  'icd-10': 'ICD-10',
  atc: 'ATC',
  'atc-de': 'ATC-DE',
}

export function isKnownSystem(system: string): system is CodeSystem {
  return (CODE_SYSTEMS as readonly string[]).includes(system)
}

export function isSystemUri(system: string): boolean {
  return /^https?:\/\/./.test(system)
}

export function systemLabel(system: string): string {
  return isKnownSystem(system) ? SYSTEM_LABELS[system] : system
}

export function codeKey(code: Pick<NodeCode, 'system' | 'code'>): string {
  return `${code.system}\u0000${code.code}`
}

const LOINC_PATTERN = /^[0-9]{1,7}-[0-9]$/
const SNOMED_PATTERN = /^[1-9][0-9]{5,17}$/
const ICD_PATTERN = /^[A-Z][0-9]{2}(\.[0-9]{1,2})?[!*+]?$/
const ATC_PATTERN = /^[A-Z]([0-9]{2}([A-Z]([A-Z]([0-9]{2})?)?)?)?$/

const WRONG_CHECK_DIGIT = 'has a wrong check digit'
const NOT_ICD = 'does not look like an ICD-10 code (such as E11 or E11.9)'
const NOT_ATC = 'does not look like an ATC code (such as A10BA02)'

const FORMAT_CHECKS: Record<CodeSystem, (code: string) => string | null> = {
  loinc: (code) => {
    if (!LOINC_PATTERN.test(code)) {
      return 'does not look like a LOINC code (digits, a dash and one digit, such as 4548-4)'
    }
    return loincCheckDigitOk(code) ? null : WRONG_CHECK_DIGIT
  },
  snomed: (code) => {
    if (!SNOMED_PATTERN.test(code)) {
      return 'does not look like a SNOMED CT code (6 to 18 digits)'
    }
    return snomedCheckDigitOk(code) ? null : WRONG_CHECK_DIGIT
  },
  'icd-10-gm': (code) => (ICD_PATTERN.test(code) ? null : NOT_ICD),
  'icd-10': (code) => (ICD_PATTERN.test(code) ? null : NOT_ICD),
  atc: (code) => (ATC_PATTERN.test(code) ? null : NOT_ATC),
  'atc-de': (code) => (ATC_PATTERN.test(code) ? null : NOT_ATC),
}

export function checkCodeFormat(code: NodeCode): string | null {
  if (!isKnownSystem(code.system)) return null
  return FORMAT_CHECKS[code.system](code.code)
}

export function loincCheckDigitOk(code: string): boolean {
  if (!LOINC_PATTERN.test(code)) return false
  const [body, check] = code.split('-')
  let sum = 0
  for (let i = 0; i < body.length; i++) {
    const digit = Number(body[body.length - 1 - i])
    const doubled = digit * 2
    sum += i % 2 === 0 ? (doubled > 9 ? doubled - 9 : doubled) : digit
  }
  return (10 - (sum % 10)) % 10 === Number(check)
}

const VERHOEFF_MULTIPLY = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 2, 3, 4, 0, 6, 7, 8, 9, 5],
  [2, 3, 4, 0, 1, 7, 8, 9, 5, 6],
  [3, 4, 0, 1, 2, 8, 9, 5, 6, 7],
  [4, 0, 1, 2, 3, 9, 5, 6, 7, 8],
  [5, 9, 8, 7, 6, 0, 4, 3, 2, 1],
  [6, 5, 9, 8, 7, 1, 0, 4, 3, 2],
  [7, 6, 5, 9, 8, 2, 1, 0, 4, 3],
  [8, 7, 6, 5, 9, 3, 2, 1, 0, 4],
  [9, 8, 7, 6, 5, 4, 3, 2, 1, 0],
]

const VERHOEFF_PERMUTE = [
  [0, 1, 2, 3, 4, 5, 6, 7, 8, 9],
  [1, 5, 7, 6, 2, 8, 3, 0, 9, 4],
  [5, 8, 0, 3, 7, 9, 6, 1, 4, 2],
  [8, 9, 1, 6, 0, 4, 3, 5, 2, 7],
  [9, 4, 5, 3, 1, 2, 6, 8, 7, 0],
  [4, 2, 8, 6, 5, 7, 3, 9, 0, 1],
  [2, 7, 9, 3, 8, 0, 6, 4, 1, 5],
  [7, 0, 4, 6, 9, 1, 3, 2, 5, 8],
]

export function snomedCheckDigitOk(code: string): boolean {
  if (!SNOMED_PATTERN.test(code)) return false
  let check = 0
  for (let i = 0; i < code.length; i++) {
    const digit = Number(code[code.length - 1 - i])
    check = VERHOEFF_MULTIPLY[check][VERHOEFF_PERMUTE[i % 8][digit]]
  }
  return check === 0
}

const UCUM_WORDINGS: Record<string, string> = {
  year: 'a',
  yr: 'a',
  month: 'mo',
  week: 'wk',
  day: 'd',
  hour: 'h',
  hr: 'h',
  minute: 'min',
  second: 's',
  sec: 's',
  gram: 'g',
  kilogram: 'kg',
  percent: '%',
  'kg/m²': 'kg/m2',
  'kg/m^2': 'kg/m2',
  mmhg: 'mm[Hg]',
  bpm: '/min',
  'beats/min': '/min',
  µg: 'ug',
  mcg: 'ug',
  'µmol/l': 'umol/L',
  '°c': 'Cel',
  celsius: 'Cel',
  litre: 'L',
  liter: 'L',
  cm: 'cm',
  mm: 'mm',
  m: 'm',
}

export function suggestUcum(text: string): string | null {
  const wording = text.trim().toLowerCase()
  const singular = wording.endsWith('s') ? wording.slice(0, -1) : wording
  for (const key of [wording, singular]) {
    if (Object.hasOwn(UCUM_WORDINGS, key)) return UCUM_WORDINGS[key]
  }
  return null
}

export type CodeType = NodeType | 'other' | null

const SYNONYM_TYPES: Record<string, Exclude<CodeType, null>> = {
  Quantitative: 'quantitative',
  Ordinal: 'ordinal',
  Nominal: 'nominal',
  Narrative: 'other',
  Document: 'other',
}

export function typeFromSynonyms(synonyms: string | null): CodeType {
  if (synonyms === null) return null
  for (const part of synonyms.split(';')) {
    const word = part.trim()
    if (Object.hasOwn(SYNONYM_TYPES, word)) return SYNONYM_TYPES[word]
  }
  return null
}

const SCALE_TYPES: Record<string, Exclude<CodeType, null>> = {
  Qn: 'quantitative',
  SemiQn: 'quantitative',
  Ord: 'ordinal',
  OrdQn: 'ordinal',
  Nom: 'nominal',
  Nar: 'other',
  Doc: 'other',
  Multi: 'other',
  Set: 'other',
}

export function typeFromScale(scale: string | null): CodeType {
  if (scale === null) return null
  return Object.hasOwn(SCALE_TYPES, scale) ? SCALE_TYPES[scale] : null
}

export function typeFits(code: CodeType, node: NodeType | undefined): boolean {
  if (code === null || code === 'other' || node === undefined) return true
  return code === node
}
