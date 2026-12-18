import {
  BaseEdge,
  EdgeLabelRenderer,
  useInternalNode,
  type ConnectionLineComponentProps,
  type EdgeProps,
  type InternalNode,
} from '@xyflow/react'
import { Bookmark } from 'lucide-react'
import type { CSSProperties } from 'react'
import { EDGE_WIDTH_PX, arrowSizePx } from '@/lib/display'
import { edgeEndpoints, type Circle } from '@/lib/geometry'
import { useGraphStore } from '@/store/graphStore'
import type { CircleFlowNode, FloatingFlowEdge } from './types'

const ARROW_OVERLAP = 1
const INTERACTION_WIDTH = 12

const SIGN_BADGES = {
  positive: { glyph: '+', label: 'Positive effect', title: 'Sign: positive' },
  negative: {
    glyph: '\u2212',
    label: 'Negative effect',
    title: 'Sign: negative',
  },
  mixed: {
    glyph: '\u00B1',
    label: 'Mixed effects per level',
    title: 'Sign: mixed',
  },
} as const

function selectEdge(id: string) {
  useGraphStore.getState().select({ kind: 'edge', id })
}

function circleOf(node: InternalNode | undefined): Circle | null {
  const width = node?.measured.width
  const height = node?.measured.height
  if (!node || !width || !height) return null
  const { x, y } = node.internals.positionAbsolute
  return {
    cx: x + width / 2,
    cy: y + height / 2,
    r: Math.min(width, height) / 2,
  }
}

export function FloatingEdge({
  id,
  source,
  target,
  data,
  selected,
}: EdgeProps<FloatingFlowEdge>) {
  const sourceCircle = circleOf(useInternalNode(source))
  const targetCircle = circleOf(useInternalNode(target))
  if (!sourceCircle || !targetCircle) return null
  const ends = edgeEndpoints(sourceCircle, targetCircle)
  if (!ends) return null
  const { sx, sy, tx, ty } = ends
  const pathKind = data?.path
  const tone = data?.tone
  const width = data?.widthPx
  const arrow = arrowSizePx(
    pathKind === undefined ? (width ?? EDGE_WIDTH_PX) : EDGE_WIDTH_PX,
  )

  const length = Math.hypot(tx - sx, ty - sy)
  const back = Math.min(arrow - ARROW_OVERLAP, length)
  const ux = length > 0 ? (tx - sx) / length : 0
  const uy = length > 0 ? (ty - sy) / length : 0
  const path = `M ${sx},${sy} L ${tx - back * ux},${ty - back * uy}`

  const markerId = `gc-arrow-${id}`
  const evidenceCount = data?.evidenceCount ?? 0
  const sign = data?.sign ? SIGN_BADGES[data.sign] : undefined

  return (
    <>
      <defs>
        <marker
          id={markerId}
          className="gc-edge-marker"
          viewBox={`0 0 ${arrow} ${arrow}`}
          refX={ARROW_OVERLAP}
          refY={arrow / 2}
          markerWidth={arrow}
          markerHeight={arrow}
          markerUnits="userSpaceOnUse"
          orient="auto"
        >
          <path
            className="gc-edge-arrow"
            data-path={pathKind}
            data-tone={tone}
            d={`M 0,0 L ${arrow},${arrow / 2} L 0,${arrow} Z`}
          />
        </marker>
      </defs>
      <BaseEdge
        id={id}
        path={path}
        className="gc-edge-path"
        data-path={pathKind}
        data-tone={tone}
        style={
          width === undefined
            ? undefined
            : ({ '--gc-edge-width': `${width}px` } as CSSProperties)
        }
        markerEnd={`url(#${markerId})`}
        interactionWidth={INTERACTION_WIDTH}
      />
      {(sign || evidenceCount > 0) && (
        <EdgeLabelRenderer>
          <div
            className="gc-edge-labels absolute flex items-center gap-1"
            style={{
              transform: `translate(-50%, -50%) translate(${(sx + tx) / 2}px, ${(sy + ty) / 2}px)`,
            }}
          >
            {sign && (
              <span
                role="img"
                className="gc-sign-badge nodrag nopan"
                data-sign={data?.sign}
                data-tone={tone}
                data-selected={selected ? '' : undefined}
                style={{ pointerEvents: 'all' }}
                aria-label={sign.label}
                title={sign.title}
                onClick={() => selectEdge(id)}
              >
                {sign.glyph}
              </span>
            )}
            {evidenceCount > 0 && (
              <button
                type="button"
                className="gc-evidence-chip nodrag nopan inline-flex h-5 cursor-pointer items-center gap-1 rounded-sm border border-input bg-background px-1.5 font-mono text-[11px] leading-none text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                style={{ pointerEvents: 'all' }}
                aria-label={`${evidenceCount} evidence ${evidenceCount === 1 ? 'item' : 'items'}`}
                onClick={() => selectEdge(id)}
              >
                <Bookmark size={10} strokeWidth={1.75} aria-hidden="true" />
                {evidenceCount}
              </button>
            )}
          </div>
        </EdgeLabelRenderer>
      )}
    </>
  )
}

export function CircleConnectionLine({
  fromNode,
  toNode,
  toX,
  toY,
}: ConnectionLineComponentProps<CircleFlowNode>) {
  const sourceCircle = circleOf(fromNode)
  if (!sourceCircle) return null
  const targetCircle =
    toNode && toNode.id !== fromNode.id ? circleOf(toNode) : null

  let ends: ReturnType<typeof edgeEndpoints>
  if (targetCircle) {
    ends = edgeEndpoints(sourceCircle, targetCircle)
  } else {
    const inside =
      Math.hypot(toX - sourceCircle.cx, toY - sourceCircle.cy) <= sourceCircle.r
    ends = inside
      ? null
      : edgeEndpoints(sourceCircle, { cx: toX, cy: toY, r: 0 }, 0)
  }
  if (!ends) return null

  return (
    <path
      className="gc-connection-line"
      d={`M ${ends.sx},${ends.sy} L ${ends.tx},${ends.ty}`}
    />
  )
}
