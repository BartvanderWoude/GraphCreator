import {
  FORM_LABELS,
  LEGEND_LABELS,
  ROLE_LABELS,
  VAR_TYPE_LABELS,
} from '@/lib/copy'
import {
  arrowSizePx,
  EDGE_WIDTH_PX,
  edgeWidthPx,
  FORM_GLYPHS,
  MARK_GLYPH_PX,
  MARK_DIAMETER_PX,
  markCentre,
  placeGlyph,
  signTone,
  TYPE_LETTERS,
  type GlyphSegment,
  type MarkCorner,
  type Tone,
} from '@/lib/display'
import { edgeEndpoints, type Circle } from '@/lib/geometry'
import type { ImageOptions } from '@/lib/imageExport'
import type { GEdge, GNode, Graph } from '@/model/graph'
import { lineHeightPx, NODE_DIAMETER_PX, nodeLabel } from '@/model/nodeSize'
import { EXPORT_PALETTES, type ExportPalette } from '@/model/palette'
import {
  FORMS,
  ROLES,
  STRENGTHS,
  VAR_TYPES,
  type Form,
  type Role,
} from '@/model/schema'
import { signBadge } from '@/model/simulation'

export const EXPORT_MARGIN_PX = 24

export const LEGEND_PX = {
  width: 96,
  padding: 8,
  row: 20,
  swatch: 10,
  gap: 8,
  beside: 16,
  font: 12,
} as const

export type LegendCorner =
  'top-right' | 'top-left' | 'bottom-right' | 'bottom-left' | 'beside'

export interface SceneCircle {
  cx: number
  cy: number
  r: number
  fill: string
  stroke: string
  strokeWidth: number
  dash?: [number, number]
}

export interface SceneText {
  x: number
  y: number
  text: string
  size: number
  weight: 400 | 500
  color: string
  anchor: 'middle' | 'start'
}

export interface SceneEdge {
  x1: number
  y1: number
  x2: number
  y2: number
  color: string
  width: number
  head: [[number, number], [number, number], [number, number]]
}

export interface SceneLegend {
  x: number
  y: number
  width: number
  height: number
  corner: LegendCorner
  background: string
  border: string
  items: { role: Role; label: string; swatch: SceneCircle; text: SceneText }[]
  rows: SceneLegendRow[]
}

export interface SceneLegendRow {
  label: string
  line?: SceneEdge
  badge?: SceneBadge
  mark?: SceneMark
  text: SceneText
}

export interface SceneBadge {
  circle: SceneCircle
  text: SceneText
}

export interface ScenePath {
  segments: GlyphSegment[]
  color: string
  width: number
}

export interface SceneMark {
  circle: SceneCircle
  path?: ScenePath
  text?: SceneText
}

export interface Scene {
  title: string
  width: number
  height: number
  background: string
  edges: SceneEdge[]
  badges: SceneBadge[]
  circles: SceneCircle[]
  texts: SceneText[]
  nodeIds: string[]
  marks: SceneMark[]
  legend: SceneLegend | null
}

const OUTLINE_WIDTH = 2
const EDGE_GAP = 2
const ARROW_OVERLAP = 1
const BASELINE = 0.34
const SWATCH_LINE = 1.5
const BADGE_RADIUS = 8
const BADGE_LINE = 1
const BADGE_FONT = 12
const BADGE_GLYPHS = {
  positive: '+',
  negative: '\u2212',
  mixed: '\u00b1',
} as const
const LEGEND_CLEARANCE = 8
const MARK_LINE = 1
const MARK_GLYPH_LINE = 1.5
const MARK_FONT = 11
const LATENT_DASH: [number, number] = [5, 3]
const SWATCH_DASH: [number, number] = [2, 1.5]
const ROW_SWATCH = 24
const LEGEND_MARK = 16
const LEGEND_HEAD = 2 / 3
const CHAR_WIDTH = 0.55

function scaled(v: number, size: number): number {
  return (v * size) / MARK_DIAMETER_PX
}

interface Box {
  left: number
  top: number
  right: number
  bottom: number
}

function circleOf(node: GNode): Circle {
  const d = NODE_DIAMETER_PX
  return { cx: node.pos.x + d / 2, cy: node.pos.y + d / 2, r: d / 2 }
}

function overlaps(a: Box, b: Box): boolean {
  return (
    a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom
  )
}

function segmentHitsBox(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  box: Box,
): boolean {
  const dx = x2 - x1
  const dy = y2 - y1
  let t0 = 0
  let t1 = 1
  for (const [p, q] of [
    [-dx, x1 - box.left],
    [dx, box.right - x1],
    [-dy, y1 - box.top],
    [dy, box.bottom - y1],
  ]) {
    if (p === 0) {
      if (q < 0) return false
      continue
    }
    const t = q / p
    if (p < 0) {
      if (t > t1) return false
      t0 = Math.max(t0, t)
    } else {
      if (t < t0) return false
      t1 = Math.min(t1, t)
    }
  }
  return true
}

function toneColor(tone: Tone, palette: ExportPalette): string {
  return tone === 'neutral' ? palette.foreground : palette[tone]
}

function edgeShape(
  sx: number,
  sy: number,
  tx: number,
  ty: number,
  color: string,
  width: number,
  head: number,
): SceneEdge {
  const length = Math.hypot(tx - sx, ty - sy)
  const ux = length > 0 ? (tx - sx) / length : 0
  const uy = length > 0 ? (ty - sy) / length : 0
  const back = Math.min(head - ARROW_OVERLAP, length)
  const bx = tx - head * ux
  const by = ty - head * uy
  const px = (-uy * head) / 2
  const py = (ux * head) / 2
  return {
    x1: sx,
    y1: sy,
    x2: tx - back * ux,
    y2: ty - back * uy,
    color,
    width,
    head: [
      [tx, ty],
      [bx + px, by + py],
      [bx - px, by - py],
    ],
  }
}

function badgeAt(
  x: number,
  y: number,
  glyph: string,
  color: string,
  palette: ExportPalette,
  markSize = MARK_DIAMETER_PX,
): SceneBadge {
  const size = scaled(BADGE_FONT, markSize)
  return {
    circle: {
      cx: x,
      cy: y,
      r: scaled(BADGE_RADIUS, markSize) - BADGE_LINE / 2,
      fill: palette.background,
      stroke: color,
      strokeWidth: BADGE_LINE,
    },
    text: {
      x,
      y: y + size * BASELINE,
      text: glyph,
      size,
      weight: 500,
      color,
      anchor: 'middle',
    },
  }
}

type MarkContent = { form: Form } | { letter: string }

function markAt(
  x: number,
  y: number,
  content: MarkContent,
  palette: ExportPalette,
  markSize = MARK_DIAMETER_PX,
): SceneMark {
  const mark: SceneMark = {
    circle: {
      cx: x,
      cy: y,
      r: markSize / 2 - MARK_LINE / 2,
      fill: palette.background,
      stroke: palette.edge,
      strokeWidth: MARK_LINE,
    },
  }
  if ('form' in content) {
    mark.path = {
      segments: placeGlyph(
        FORM_GLYPHS[content.form],
        x,
        y,
        scaled(MARK_GLYPH_PX, markSize),
      ),
      color: palette.edge,
      width: scaled(MARK_GLYPH_LINE, markSize),
    }
  } else {
    const size = scaled(MARK_FONT, markSize)
    mark.text = {
      x,
      y: y + size * BASELINE,
      text: content.letter,
      size,
      weight: 500,
      color: palette.edge,
      anchor: 'middle',
    }
  }
  return mark
}

type Look =
  { color: string; width: number; badge?: string } | { mark: MarkContent }

interface LegendRowSpec {
  labels: string[]
  look: Look
}

interface LegendContent {
  roles: Role[]
  rows: LegendRowSpec[]
  dashedLatent: boolean
}

function displayRows(
  graph: Graph,
  drawn: GEdge[],
  opts: ImageOptions,
  palette: ExportPalette,
): LegendRowSpec[] {
  const specs: LegendRowSpec[] = []
  if ((opts.signs || opts.signColors) && drawn.some((e) => signBadge(e.sign))) {
    const used = new Set(drawn.map((e) => signBadge(e.sign) ?? 'noSign'))
    for (const value of ['positive', 'negative', 'mixed', 'noSign'] as const) {
      if (!used.has(value) || (value === 'noSign' && !opts.signColors)) continue
      const tone: Tone =
        value === 'positive' || value === 'negative' ? value : 'neutral'
      const look: Look = {
        color: opts.signColors ? toneColor(tone, palette) : palette.edge,
        width: EDGE_WIDTH_PX,
      }
      if (opts.signs && value !== 'noSign') look.badge = BADGE_GLYPHS[value]
      specs.push({ labels: [LEGEND_LABELS[value]], look })
    }
  }
  if (opts.strength && drawn.some((e) => e.strength)) {
    const used = new Set(drawn.map((e) => e.strength ?? 'noStrength'))
    for (const value of [...STRENGTHS, 'noStrength'] as const) {
      if (!used.has(value)) continue
      const width = edgeWidthPx(value === 'noStrength' ? undefined : value)
      specs.push({
        labels: [LEGEND_LABELS[value]],
        look: { color: palette.edge, width },
      })
    }
  }
  if (opts.forms) {
    const used = new Set(graph.nodes.map((n) => n.form))
    for (const form of FORMS) {
      if (used.has(form))
        specs.push({ labels: [FORM_LABELS[form]], look: { mark: { form } } })
    }
  }
  if (opts.types) {
    const used = new Set(graph.nodes.map((n) => n.varType))
    for (const type of VAR_TYPES) {
      if (!used.has(type)) continue
      specs.push({
        labels: [VAR_TYPE_LABELS[type]],
        look: { mark: { letter: TYPE_LETTERS[type] } },
      })
    }
  }
  const merged = new Map<string, LegendRowSpec>()
  for (const spec of specs) {
    const key = JSON.stringify(spec.look)
    const first = merged.get(key)
    if (first) first.labels.push(...spec.labels)
    else merged.set(key, spec)
  }
  return [...merged.values()]
}

function legendSize(content: LegendContent): { width: number; height: number } {
  const n = content.roles.length + content.rows.length
  const height = 2 * LEGEND_PX.padding + n * LEGEND_PX.row
  if (content.rows.length === 0) return { width: LEGEND_PX.width, height }
  const labels = [
    ...content.roles.map((role) => ROLE_LABELS[role]),
    ...content.rows.map((row) => row.labels.join(' or ')),
  ]
  const chars = Math.max(...labels.map((label) => [...label].length))
  const width =
    2 * LEGEND_PX.padding +
    ROW_SWATCH +
    LEGEND_PX.gap +
    chars * CHAR_WIDTH * LEGEND_PX.font
  return { width: Math.max(LEGEND_PX.width, width), height }
}

function legendAt(
  x: number,
  y: number,
  corner: LegendCorner,
  content: LegendContent,
  palette: ExportPalette,
): SceneLegend {
  const { roles, rows } = content
  const column = rows.length > 0 ? ROW_SWATCH : LEGEND_PX.swatch
  const left = x + LEGEND_PX.padding
  const swatchX = left + column / 2
  const middleOf = (i: number) =>
    y + LEGEND_PX.padding + (i + 0.5) * LEGEND_PX.row
  const label = (text: string, middle: number): SceneText => ({
    x: left + column + LEGEND_PX.gap,
    y: middle + LEGEND_PX.font * BASELINE,
    text,
    size: LEGEND_PX.font,
    weight: 400,
    color: palette.foreground,
    anchor: 'start',
  })
  return {
    x,
    y,
    ...legendSize(content),
    corner,
    background: palette.background,
    border: palette.border,
    items: roles.map((role, i) => {
      const middle = middleOf(i)
      const swatch: SceneCircle = {
        cx: swatchX,
        cy: middle,
        r: LEGEND_PX.swatch / 2 - SWATCH_LINE / 2,
        fill: palette.roles[role].fill,
        stroke: palette.roles[role].line,
        strokeWidth: SWATCH_LINE,
      }
      if (role === 'latent' && content.dashedLatent) swatch.dash = SWATCH_DASH
      return {
        role,
        label: ROLE_LABELS[role],
        swatch,
        text: label(ROLE_LABELS[role], middle),
      }
    }),
    rows: rows.map(({ labels, look }, i) => {
      const middle = middleOf(roles.length + i)
      const text = labels.join(' or ')
      const row: SceneLegendRow = { label: text, text: label(text, middle) }
      if ('mark' in look) {
        row.mark = markAt(swatchX, middle, look.mark, palette, LEGEND_MARK)
        return row
      }
      const head = arrowSizePx(look.width) * LEGEND_HEAD
      const tip = left + ROW_SWATCH
      row.line = edgeShape(
        left,
        middle,
        tip,
        middle,
        look.color,
        look.width,
        head,
      )
      if (look.badge) {
        row.badge = badgeAt(
          left + (ROW_SWATCH - head) / 2,
          middle,
          look.badge,
          look.color,
          palette,
          LEGEND_MARK,
        )
      }
      return row
    }),
  }
}

export function imageScene(graph: Graph, opts: ImageOptions = {}): Scene {
  const palette = EXPORT_PALETTES[opts.theme ?? 'light']
  const scene: Scene = {
    title: graph.name ?? 'Graph',
    width: 2 * EXPORT_MARGIN_PX,
    height: 2 * EXPORT_MARGIN_PX,
    background: palette.background,
    edges: [],
    badges: [],
    circles: [],
    texts: [],
    nodeIds: [],
    marks: [],
    legend: null,
  }
  if (graph.nodes.length === 0) return scene

  const canvasCircles = new Map(graph.nodes.map((n) => [n.id, circleOf(n)]))
  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity
  for (const node of graph.nodes) {
    const d = NODE_DIAMETER_PX
    minX = Math.min(minX, node.pos.x)
    minY = Math.min(minY, node.pos.y)
    maxX = Math.max(maxX, node.pos.x + d)
    maxY = Math.max(maxY, node.pos.y + d)
  }
  const ox = minX - EXPORT_MARGIN_PX
  const oy = minY - EXPORT_MARGIN_PX
  scene.width = Math.ceil(maxX - minX + 2 * EXPORT_MARGIN_PX)
  scene.height = Math.ceil(maxY - minY + 2 * EXPORT_MARGIN_PX)

  const drawn: GEdge[] = []
  for (const edge of graph.edges) {
    const source = canvasCircles.get(edge.source)
    const target = canvasCircles.get(edge.target)
    const ends =
      source && target ? edgeEndpoints(source, target, EDGE_GAP) : null
    if (!ends) continue
    drawn.push(edge)
    const sx = ends.sx - ox
    const sy = ends.sy - oy
    const tx = ends.tx - ox
    const ty = ends.ty - oy
    const color = opts.signColors
      ? toneColor(signTone(edge.sign), palette)
      : palette.edge
    const width = opts.strength ? edgeWidthPx(edge.strength) : EDGE_WIDTH_PX
    scene.edges.push(
      edgeShape(sx, sy, tx, ty, color, width, arrowSizePx(width)),
    )
    const badge = opts.signs ? signBadge(edge.sign) : undefined
    if (badge) {
      scene.badges.push(
        badgeAt(
          (sx + tx) / 2,
          (sy + ty) / 2,
          BADGE_GLYPHS[badge],
          color,
          palette,
        ),
      )
    }
  }

  for (const node of graph.nodes) {
    const c = canvasCircles.get(node.id)!
    const colors = palette.roles[node.role]
    const cx = c.cx - ox
    const cy = c.cy - oy
    const circle: SceneCircle = {
      cx,
      cy,
      r: c.r - OUTLINE_WIDTH / 2,
      fill: colors.fill,
      stroke: colors.line,
      strokeWidth: OUTLINE_WIDTH,
    }
    if (opts.dashedLatent && node.role === 'latent') circle.dash = LATENT_DASH
    scene.circles.push(circle)
    scene.nodeIds.push(node.id)
    const { lines, fontSizePx: fontSize } = nodeLabel(node.name)
    const pitch = lineHeightPx(fontSize)
    lines.forEach((line, i) => {
      const middle = cy + (i - (lines.length - 1) / 2) * pitch
      scene.texts.push({
        x: cx,
        y: middle + fontSize * BASELINE,
        text: line,
        size: fontSize,
        weight: 500,
        color: colors.text,
        anchor: 'middle',
      })
    })
    const marks: [MarkCorner, MarkContent][] = []
    if (opts.types && node.varType)
      marks.push(['top-left', { letter: TYPE_LETTERS[node.varType] }])
    if (opts.forms && node.form) marks.push(['top-right', { form: node.form }])
    for (const [corner, content] of marks) {
      const at = markCentre(cx, cy, NODE_DIAMETER_PX / 2, corner)
      scene.marks.push(markAt(at.x, at.y, content, palette))
    }
  }

  if (opts.legend) {
    const used = new Set(graph.nodes.map((n) => n.role))
    const content: LegendContent = {
      roles: ROLES.filter((role) => used.has(role)),
      rows: displayRows(graph, drawn, opts, palette),
      dashedLatent: opts.dashedLatent === true,
    }
    scene.legend = placeLegend(
      scene,
      content,
      palette,
      maxX - minX,
      maxY - minY,
    )
  }
  return scene
}

function placeLegend(
  scene: Scene,
  content: LegendContent,
  palette: ExportPalette,
  width: number,
  height: number,
): SceneLegend | null {
  if (content.roles.length === 0) return null
  const { width: w, height: h } = legendSize(content)
  const left = EXPORT_MARGIN_PX
  const top = EXPORT_MARGIN_PX
  const right = EXPORT_MARGIN_PX + width
  const bottom = EXPORT_MARGIN_PX + height
  const corners: [LegendCorner, number, number][] = [
    ['top-right', right - w, top],
    ['top-left', left, top],
    ['bottom-right', right - w, bottom - h],
    ['bottom-left', left, bottom - h],
  ]
  const squares: Box[] = scene.circles.map((c) => {
    const r = c.r + c.strokeWidth / 2
    return { left: c.cx - r, top: c.cy - r, right: c.cx + r, bottom: c.cy + r }
  })
  for (const [corner, x, y] of corners) {
    const grown: Box = {
      left: x - LEGEND_CLEARANCE,
      top: y - LEGEND_CLEARANCE,
      right: x + w + LEGEND_CLEARANCE,
      bottom: y + h + LEGEND_CLEARANCE,
    }
    const blocked =
      squares.some((square) => overlaps(grown, square)) ||
      scene.edges.some((e) =>
        segmentHitsBox(e.x1, e.y1, e.head[0][0], e.head[0][1], grown),
      )
    if (!blocked) return legendAt(x, y, corner, content, palette)
  }
  scene.width = Math.ceil(scene.width + LEGEND_PX.beside + w)
  scene.height = Math.max(scene.height, Math.ceil(h + 2 * EXPORT_MARGIN_PX))
  return legendAt(right + LEGEND_PX.beside, top, 'beside', content, palette)
}
