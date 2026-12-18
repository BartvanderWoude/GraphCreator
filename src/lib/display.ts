import type { EdgeSign, Form, Strength, VarType } from '@/model/schema'
import { signBadge } from '@/model/simulation'

export type DisplayKey =
  'signs' | 'signColors' | 'strength' | 'forms' | 'types' | 'dashedLatent'

export const DISPLAY_KEYS: readonly DisplayKey[] = [
  'signs',
  'signColors',
  'strength',
  'forms',
  'types',
  'dashedLatent',
]

export type DisplayOptions = Record<DisplayKey, boolean>

export const DISPLAY_DEFAULTS: DisplayOptions = {
  signs: false,
  signColors: false,
  strength: false,
  forms: false,
  types: false,
  dashedLatent: false,
}

export type Tone = 'positive' | 'negative' | 'neutral'

export function signTone(sign: EdgeSign | undefined): Tone {
  const badge = signBadge(sign)
  return badge === 'positive' || badge === 'negative' ? badge : 'neutral'
}

export const EDGE_WIDTH_PX = 1.5

export const STRENGTH_WIDTHS_PX: Record<Strength, number> = {
  small: 1.5,
  medium: 3,
  large: 4.5,
}

export function edgeWidthPx(strength: Strength | undefined): number {
  return strength === undefined ? EDGE_WIDTH_PX : STRENGTH_WIDTHS_PX[strength]
}

export function arrowSizePx(width: number): number {
  return 6 + 2 * width
}

export const TYPE_LETTERS: Record<VarType, string> = {
  categorical: 'C',
  ordinal: 'O',
  continuous: 'N',
  discrete: 'D',
}

export type GlyphSegment =
  | ['M', number, number]
  | ['L', number, number]
  | ['C', number, number, number, number, number, number]

export const GLYPH_BOX = 12

export const FORM_GLYPHS: Record<Form, GlyphSegment[]> = {
  linear: [
    ['M', 1, 11],
    ['L', 11, 1],
  ],
  smooth: [
    ['M', 1, 11],
    ['C', 6, 11, 6, 1, 11, 1],
  ],
  threshold: [
    ['M', 1, 10],
    ['L', 6, 10],
    ['L', 6, 2],
    ['L', 11, 2],
  ],
}

export function placeGlyph(
  segments: GlyphSegment[],
  cx: number,
  cy: number,
  size: number,
): GlyphSegment[] {
  const scale = size / GLYPH_BOX
  const left = cx - size / 2
  const top = cy - size / 2
  const x = (v: number) => left + v * scale
  const y = (v: number) => top + v * scale
  return segments.map((s): GlyphSegment => {
    switch (s[0]) {
      case 'M':
      case 'L':
        return [s[0], x(s[1]), y(s[2])]
      case 'C':
        return ['C', x(s[1]), y(s[2]), x(s[3]), y(s[4]), x(s[5]), y(s[6])]
    }
  })
}

function num(n: number): string {
  const r = Math.round(n * 100) / 100
  return String(r === 0 ? 0 : r)
}

export function glyphPathData(segments: GlyphSegment[]): string {
  return segments
    .map(([command, ...values]) => [command, ...values.map(num)].join(' '))
    .join(' ')
}

export const MARK_DIAMETER_PX = 20

export const MARK_GLYPH_PX = 10

export type MarkCorner = 'top-left' | 'top-right'

export function markCentre(
  cx: number,
  cy: number,
  r: number,
  corner: MarkCorner,
): { x: number; y: number } {
  const d = r / Math.SQRT2
  return { x: corner === 'top-left' ? cx - d : cx + d, y: cy - d }
}
