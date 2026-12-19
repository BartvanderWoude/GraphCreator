import type { NodeCode } from './graph'
import { CODE_SYSTEMS, type CodeSystem, type VarType } from './schema'

export const SYSTEM_URIS: Record<CodeSystem, string> = {
  loinc: 'http://loinc.org',
  snomed: 'http://snomed.info/sct',
  'icd-10-gm': 'http://fhir.de/CodeSystem/bfarm/icd-10-gm',
  'icd-10': 'http://hl7.org/fhir/sid/icd-10',
  atc: 'http://www.whocc.no/atc',
}

export const SYSTEM_LABELS: Record<CodeSystem, string> = {
  loinc: 'LOINC',
  snomed: 'SNOMED CT',
  'icd-10-gm': 'ICD-10-GM',
  'icd-10': 'ICD-10',
  atc: 'ATC',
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

export function checkCodeFormat(_code: NodeCode): string | null {
  return null
}

export function loincCheckDigitOk(_code: string): boolean {
  return true
}

export function snomedCheckDigitOk(_code: string): boolean {
  return true
}

export function suggestUcum(_text: string): string | null {
  return null
}

export type LoincKind = 'numeric' | 'coded' | 'other'

export function loincKind(datatype: string | null): LoincKind {
  if (datatype === 'REAL') return 'numeric'
  if (datatype === 'CNE' || datatype === 'CWE') return 'coded'
  return 'other'
}

export function kindFitsType(
  kind: LoincKind,
  varType: VarType | undefined,
): boolean {
  if (varType === undefined || kind === 'other') return true
  const leveled = varType === 'categorical' || varType === 'ordinal'
  return kind === 'numeric' ? !leveled : leveled
}

export function typeForKind(kind: LoincKind): VarType | undefined {
  if (kind === 'numeric') return 'continuous'
  if (kind === 'coded') return 'categorical'
  return undefined
}
