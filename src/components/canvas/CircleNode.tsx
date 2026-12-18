import { Handle, Position, useConnection, type NodeProps } from '@xyflow/react'
import { TriangleAlert } from 'lucide-react'
import { MARK_LABELS, ROLE_LABELS } from '@/lib/copy'
import {
  FORM_GLYPHS,
  MARK_GLYPH_PX,
  MARK_DIAMETER_PX,
  TYPE_LETTERS,
  glyphPathData,
  markCentre,
  placeGlyph,
  type MarkCorner,
} from '@/lib/display'
import { cn } from '@/lib/utils'
import { NODE_DIAMETER_PX, nodeLabel } from '@/model/nodeSize'
import type { Form, VarType } from '@/model/schema'
import type { CircleFlowNode } from './types'

const TYPE_OF_LETTER = new Map(
  (Object.entries(TYPE_LETTERS) as [VarType, string][]).map(
    ([varType, letter]) => [letter, varType],
  ),
)

const GLYPH_PATHS = Object.fromEntries(
  (Object.keys(FORM_GLYPHS) as Form[]).map((form) => [
    form,
    glyphPathData(
      placeGlyph(
        FORM_GLYPHS[form],
        MARK_GLYPH_PX / 2,
        MARK_GLYPH_PX / 2,
        MARK_GLYPH_PX,
      ),
    ),
  ]),
) as Record<Form, string>

function rimPosition(corner: MarkCorner): { top: number; left: number } {
  const r = NODE_DIAMETER_PX / 2
  const { x, y } = markCentre(r, r, r, corner)
  return { top: y - MARK_DIAMETER_PX / 2, left: x - MARK_DIAMETER_PX / 2 }
}

export function CircleNode({
  id,
  data,
  selected,
  isConnectable,
}: NodeProps<CircleFlowNode>) {
  const connecting = useConnection((c) =>
    c.inProgress ? (c.fromNode.id === id ? 'from' : 'other') : null,
  )
  const label = nodeLabel(data.name)
  const markType =
    data.typeLetter === undefined
      ? undefined
      : TYPE_OF_LETTER.get(data.typeLetter)
  const typeLabel = markType && MARK_LABELS.type(markType)
  const dotCorner: MarkCorner =
    data.form === undefined ? 'top-right' : 'top-left'

  return (
    <div
      className={cn(
        'gc-node',
        connecting && 'gc-connecting',
        (data.connectSource || data.highlighted || connecting === 'from') &&
          'gc-rim-on',
        selected && 'gc-selected',
      )}
      style={{ width: NODE_DIAMETER_PX, height: NODE_DIAMETER_PX }}
    >
      <Handle
        type="source"
        position={Position.Top}
        className="gc-handle gc-source"
        isConnectable={isConnectable}
      />
      <div
        role="img"
        aria-label={`${data.name}, ${ROLE_LABELS[data.role]}`}
        data-role={data.role}
        data-dashed={data.dashed ? '' : undefined}
        className="gc-circle"
        style={{ fontSize: `${label.fontSizePx}px` }}
        title={label.truncated ? data.name : undefined}
      >
        {label.lines.map((line, i) => (
          <span key={i} className="gc-line">
            {line}
          </span>
        ))}
      </div>
      {data.untyped && (
        <span
          role="img"
          className="gc-untyped"
          title="No variable type"
          aria-label="No variable type"
          style={rimPosition(dotCorner)}
        >
          <TriangleAlert size={12} strokeWidth={1.75} aria-hidden="true" />
        </span>
      )}
      {data.typeLetter !== undefined && (
        <span
          role="img"
          className="gc-mark gc-type-mark"
          aria-label={typeLabel}
          title={typeLabel}
          style={rimPosition('top-left')}
        >
          <span aria-hidden="true">{data.typeLetter}</span>
        </span>
      )}
      {data.form !== undefined && (
        <span
          role="img"
          className="gc-mark gc-form-mark"
          aria-label={MARK_LABELS.form(data.form)}
          title={MARK_LABELS.form(data.form)}
          style={rimPosition('top-right')}
        >
          <svg
            width={MARK_GLYPH_PX}
            height={MARK_GLYPH_PX}
            viewBox={`0 0 ${MARK_GLYPH_PX} ${MARK_GLYPH_PX}`}
            aria-hidden="true"
          >
            <path d={GLYPH_PATHS[data.form]} />
          </svg>
        </span>
      )}
      {data.pointer !== undefined && (
        <span className="gc-pointer" data-lesson-pointer="" aria-hidden="true">
          <span className="gc-pointer-label">{data.pointer}</span>
        </span>
      )}
      <Handle
        type="target"
        position={Position.Top}
        className="gc-handle gc-target"
        isConnectable={isConnectable}
        isConnectableStart={false}
      />
    </div>
  )
}
