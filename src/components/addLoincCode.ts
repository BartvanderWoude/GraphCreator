import { toast } from 'sonner'
import { CODES, VAR_TYPE_LABELS } from '@/lib/copy'
import type { LoincItem } from '@/lib/terminology'
import { codeKey, loincKind, typeForKind } from '@/model/codes'
import type { GNode, NodeCode } from '@/model/graph'
import { isNumericType, type VarType } from '@/model/schema'
import { useGraphStore } from '@/store/graphStore'

export function hasCode(
  node: GNode,
  code: Pick<NodeCode, 'system' | 'code'>,
): boolean {
  const key = codeKey(code)
  return (node.codes ?? []).some((c) => codeKey(c) === key)
}

export function addLoincCode(node: GNode, item: LoincItem): void {
  const code: NodeCode = { system: 'loinc', code: item.code }
  if (hasCode(node, code)) return
  if (item.display.trim() !== '') code.display = item.display
  const patch: Partial<Omit<GNode, 'id' | 'name'>> = {
    codes: [...(node.codes ?? []), code],
  }
  let setType: VarType | undefined
  if (node.varType === undefined) {
    setType = typeForKind(loincKind(item.datatype))
    if (setType !== undefined) patch.varType = setType
  }
  let setUnit: string | undefined
  if (
    isNumericType(setType ?? node.varType) &&
    node.unit === undefined &&
    item.units.length > 0
  ) {
    setUnit = item.units[0]
    patch.unit = setUnit
  }
  useGraphStore.getState().updateNode(node.id, patch)
  toast(addedMessage(item.code, setType, setUnit))
}

function addedMessage(
  code: string,
  type: VarType | undefined,
  unit: string | undefined,
): string {
  if (type !== undefined && unit !== undefined)
    return CODES.addedTypeAndUnit(code, VAR_TYPE_LABELS[type], unit)
  if (type !== undefined) return CODES.addedType(code, VAR_TYPE_LABELS[type])
  if (unit !== undefined) return CODES.addedUnit(code, unit)
  return CODES.added(code)
}
