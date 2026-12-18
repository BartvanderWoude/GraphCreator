export interface Circle {
  cx: number
  cy: number
  r: number
}

export function edgeEndpoints(
  source: Circle,
  target: Circle,
  gapPx = 2,
): { sx: number; sy: number; tx: number; ty: number } | null {
  const dx = target.cx - source.cx
  const dy = target.cy - source.cy
  const length = Math.hypot(dx, dy)
  if (length === 0) return null
  const ux = dx / length
  const uy = dy / length
  return {
    sx: source.cx + source.r * ux,
    sy: source.cy + source.r * uy,
    tx: target.cx - (target.r + gapPx) * ux,
    ty: target.cy - (target.r + gapPx) * uy,
  }
}
