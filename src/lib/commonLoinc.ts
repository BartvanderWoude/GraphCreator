import type { CodeType } from '@/model/codes'
import type { CommonCode } from '@/model/commonCodes'

interface FileEntry {
  code: string
  display: string
  datatype: string | null
  unit: string | null
  si?: number
  us?: number
}

function typeFromDatatype(datatype: string | null): CodeType {
  if (datatype === 'REAL') return 'quantitative'
  if (datatype === 'CNE' || datatype === 'CWE') return 'nominal'
  return 'other'
}

function fromFile({ datatype, ...entry }: FileEntry): CommonCode {
  return { ...entry, type: typeFromDatatype(datatype) }
}

let override: CommonCode[] | null = null
let loading: Promise<CommonCode[]> | null = null

export function loadCommonCodes(): Promise<CommonCode[]> {
  if (override !== null) return Promise.resolve(override)
  loading ??= import('@/data/commonLoinc.json').then(
    (file) => (file.default as FileEntry[]).map(fromFile),
    () => [],
  )
  return loading
}

export function setCommonCodes(list: CommonCode[] | null): void {
  override = list
}
