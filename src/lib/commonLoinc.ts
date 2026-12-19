import type { CommonCode } from '@/model/commonCodes'

let override: CommonCode[] | null = null
let loading: Promise<CommonCode[]> | null = null

export function loadCommonCodes(): Promise<CommonCode[]> {
  if (override !== null) return Promise.resolve(override)
  loading ??= import('@/data/commonLoinc.json').then(
    (file) => file.default as CommonCode[],
    () => [],
  )
  return loading
}

export function setCommonCodes(list: CommonCode[] | null): void {
  override = list
}
