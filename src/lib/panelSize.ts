export const SIDEBAR_ICONS_PX = 56
export const SIDEBAR_MIN_PX = 176
export const SIDEBAR_DEFAULT_PX = 208
export const SIDEBAR_SNAP_PX = 120

export const SIDE_PANEL_MIN_PX = 280
export const SIDE_PANEL_DEFAULT_PX = 320
export const SIDE_PANEL_SNAP_PX = 140
export const SIDE_PANEL_STRIP_PX = 28

export const LESSON_PANEL_MIN_PX = 240
export const LESSON_PANEL_DEFAULT_PX = 300

export const RESIZE_STEP_PX = 16
export const CENTRE_MIN_PX = 240
export const PANEL_MAX_PX = 4000

export function clampPx(px: number, min: number, max: number): number {
  return Math.round(Math.min(max, Math.max(min, px)))
}

export function snapSidebar(px: number): { collapsed: boolean; width: number } {
  if (px < SIDEBAR_SNAP_PX) return { collapsed: true, width: SIDEBAR_MIN_PX }
  return {
    collapsed: false,
    width: clampPx(px, SIDEBAR_MIN_PX, PANEL_MAX_PX),
  }
}

export function snapSidePanel(px: number): {
  collapsed: boolean
  width: number
} {
  if (px < SIDE_PANEL_SNAP_PX) {
    return { collapsed: true, width: SIDE_PANEL_MIN_PX }
  }
  return {
    collapsed: false,
    width: clampPx(px, SIDE_PANEL_MIN_PX, PANEL_MAX_PX),
  }
}

export function widestPx(panelPx: number, centrePx: number): number {
  return Math.floor(panelPx + centrePx - CENTRE_MIN_PX)
}

export function readPx(
  storage: Pick<Storage, 'getItem'> | null,
  key: string,
  fallback: number,
  min: number,
  max: number,
): number {
  if (storage === null) return fallback
  try {
    const text = storage.getItem(key)
    if (text === null) return fallback
    const px = Number(text)
    return Number.isFinite(px) ? clampPx(px, min, max) : fallback
  } catch {
    return fallback
  }
}

export function writePx(
  storage: Pick<Storage, 'setItem'> | null,
  key: string,
  px: number,
): void {
  if (storage === null) return
  try {
    storage.setItem(key, String(px))
  } catch {}
}
