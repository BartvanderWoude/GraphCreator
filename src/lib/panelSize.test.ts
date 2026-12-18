import { describe, expect, it } from 'vitest'
import {
  CENTRE_MIN_PX,
  SIDE_PANEL_MIN_PX,
  SIDE_PANEL_SNAP_PX,
  SIDEBAR_MIN_PX,
  SIDEBAR_SNAP_PX,
  clampPx,
  readPx,
  snapSidePanel,
  snapSidebar,
  widestPx,
  writePx,
} from '@/lib/panelSize'

describe('panelSize', () => {
  it('clamps and rounds a width', () => {
    expect(clampPx(10, 100, 200)).toBe(100)
    expect(clampPx(150.6, 100, 200)).toBe(151)
    expect(clampPx(900, 100, 200)).toBe(200)
  })

  it('snaps the sidebar to icons close to the edge', () => {
    expect(snapSidebar(0).collapsed).toBe(true)
    expect(snapSidebar(SIDEBAR_SNAP_PX - 1).collapsed).toBe(true)
  })

  it('opens the sidebar at its minimum just past the snap point', () => {
    expect(snapSidebar(SIDEBAR_SNAP_PX)).toEqual({
      collapsed: false,
      width: SIDEBAR_MIN_PX,
    })
  })

  it('follows the pointer above the minimum, with no fixed maximum', () => {
    expect(snapSidebar(250)).toEqual({ collapsed: false, width: 250 })
    expect(snapSidebar(900)).toEqual({ collapsed: false, width: 900 })
  })

  it('snaps the side panel shut close to the edge', () => {
    expect(snapSidePanel(SIDE_PANEL_SNAP_PX - 1).collapsed).toBe(true)
    expect(snapSidePanel(SIDE_PANEL_SNAP_PX)).toEqual({
      collapsed: false,
      width: SIDE_PANEL_MIN_PX,
    })
    expect(snapSidePanel(1000)).toEqual({ collapsed: false, width: 1000 })
  })

  it('lets a panel take all of the centre but its minimum', () => {
    expect(widestPx(300, 600)).toBe(900 - CENTRE_MIN_PX)
    expect(widestPx(300.4, CENTRE_MIN_PX)).toBe(300)
  })

  it('reads a stored width, clamped, and falls back on bad values', () => {
    const store = new Map<string, string>()
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => void store.set(key, value),
    }
    expect(readPx(storage, 'k', 300, 100, 400)).toBe(300)
    writePx(storage, 'k', 250)
    expect(readPx(storage, 'k', 300, 100, 400)).toBe(250)
    writePx(storage, 'k', 9000)
    expect(readPx(storage, 'k', 300, 100, 400)).toBe(400)
    store.set('k', 'wide')
    expect(readPx(storage, 'k', 300, 100, 400)).toBe(300)
    expect(readPx(null, 'k', 300, 100, 400)).toBe(300)
  })
})
