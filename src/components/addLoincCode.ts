import { toast } from 'sonner'
import { CODES, TYPE_LABELS } from '@/lib/copy'
import type { LoincItem } from '@/lib/terminology'
import { codeKey } from '@/model/codes'
import type { GNode, NodeCode } from '@/model/graph'
import { isQuantitative, NODE_TYPES, type NodeType } from '@/model/schema'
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
  let setType: NodeType | undefined
  if (node.type === undefined && isNodeType(item.type)) {
    setType = item.type
    patch.type = setType
  }
  let setUnit: string | undefined
  if (
    isQuantitative(setType ?? node.type) &&
    node.unit === undefined &&
    item.units.length > 0
  ) {
    setUnit = item.units[0]
    patch.unit = setUnit
  }
  useGraphStore.getState().updateNode(node.id, patch)
  toast(addedMessage(item.code, setType, setUnit))
}

function isNodeType(type: LoincItem['type']): type is NodeType {
  return (NODE_TYPES as readonly unknown[]).includes(type)
}

function addedMessage(
  code: string,
  type: NodeType | undefined,
  unit: string | undefined,
): string {
  if (type !== undefined && unit !== undefined)
    return CODES.addedTypeAndUnit(code, TYPE_LABELS[type], unit)
  if (type !== undefined) return CODES.addedType(code, TYPE_LABELS[type])
  if (unit !== undefined) return CODES.addedUnit(code, unit)
  return CODES.added(code)
}
