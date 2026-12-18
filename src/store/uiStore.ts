import { create } from 'zustand'
import {
  DISPLAY_DEFAULTS,
  DISPLAY_KEYS,
  type DisplayKey,
  type DisplayOptions,
} from '@/lib/display'
import {
  LESSON_PANEL_DEFAULT_PX,
  LESSON_PANEL_MIN_PX,
  SIDEBAR_DEFAULT_PX,
  SIDEBAR_MIN_PX,
  SIDE_PANEL_DEFAULT_PX,
  PANEL_MAX_PX,
  SIDE_PANEL_MIN_PX,
  clampPx,
  readPx,
  writePx,
} from '@/lib/panelSize'
import { safeLocalStorage } from '@/lib/welcome'

export type Tool = 'select' | 'add' | 'connect'
export type AutosaveStatus = 'on' | 'blocked' | 'paused'

export type AnalysisKey =
  'report' | 'adjustment' | 'paths' | 'instruments' | 'independencies'

export const ANALYSIS_KEYS: readonly AnalysisKey[] = [
  'report',
  'adjustment',
  'paths',
  'instruments',
  'independencies',
]

export const ANALYSIS_KEY = 'graphcreator:analysis'

export const ANALYSIS_DEFAULTS: Record<AnalysisKey, boolean> = {
  report: true,
  adjustment: true,
  paths: false,
  instruments: false,
  independencies: false,
}

export type SidePanelTab = 'edit' | 'analysis'

export function readAnalysisOn(
  storage: Pick<Storage, 'getItem'> | null,
): Record<AnalysisKey, boolean> {
  const on = { ...ANALYSIS_DEFAULTS }
  if (storage === null) return on
  try {
    const text = storage.getItem(ANALYSIS_KEY)
    if (text === null) return on
    const stored: unknown = JSON.parse(text)
    if (
      typeof stored !== 'object' ||
      stored === null ||
      Array.isArray(stored)
    ) {
      return on
    }
    const record = stored as Record<string, unknown>
    for (const key of ANALYSIS_KEYS) {
      const value = record[key]
      if (typeof value === 'boolean') on[key] = value
    }
    return on
  } catch {
    return { ...ANALYSIS_DEFAULTS }
  }
}

export function writeAnalysisOn(
  storage: Pick<Storage, 'setItem'> | null,
  on: Record<AnalysisKey, boolean>,
): void {
  if (storage === null) return
  try {
    storage.setItem(ANALYSIS_KEY, JSON.stringify(on))
  } catch {}
}

export const DISPLAY_STORAGE_KEY = 'graphcreator:display'

export function readDisplay(
  storage: Pick<Storage, 'getItem'> | null,
): DisplayOptions {
  const display = { ...DISPLAY_DEFAULTS }
  if (storage === null) return display
  try {
    const text = storage.getItem(DISPLAY_STORAGE_KEY)
    if (text === null) return display
    const stored: unknown = JSON.parse(text)
    if (
      typeof stored !== 'object' ||
      stored === null ||
      Array.isArray(stored)
    ) {
      return display
    }
    const record = stored as Record<string, unknown>
    for (const key of DISPLAY_KEYS) {
      const value = record[key]
      if (typeof value === 'boolean') display[key] = value
    }
    return display
  } catch {
    return { ...DISPLAY_DEFAULTS }
  }
}

export function writeDisplay(
  storage: Pick<Storage, 'setItem'> | null,
  display: DisplayOptions,
): void {
  if (storage === null) return
  try {
    storage.setItem(DISPLAY_STORAGE_KEY, JSON.stringify(display))
  } catch {}
}

export const DAGITTY_DETAILS_KEY = 'graphcreator:dagitty-details'

export function readDagittyDetails(
  storage: Pick<Storage, 'getItem'> | null,
): boolean {
  if (storage === null) return false
  try {
    return storage.getItem(DAGITTY_DETAILS_KEY) === '1'
  } catch {
    return false
  }
}

export function writeDagittyDetails(
  storage: Pick<Storage, 'setItem'> | null,
  on: boolean,
): void {
  if (storage === null) return
  try {
    storage.setItem(DAGITTY_DETAILS_KEY, on ? '1' : '0')
  } catch {}
}

export const SIMULATION_OPEN_KEY = 'graphcreator:simulation-open'

export function readSimulationOpen(
  storage: Pick<Storage, 'getItem'> | null,
): boolean {
  if (storage === null) return false
  try {
    return storage.getItem(SIMULATION_OPEN_KEY) === '1'
  } catch {
    return false
  }
}

export function writeSimulationOpen(
  storage: Pick<Storage, 'setItem'> | null,
  open: boolean,
): void {
  if (storage === null) return
  try {
    storage.setItem(SIMULATION_OPEN_KEY, open ? '1' : '0')
  } catch {}
}

export const SIDEBAR_COLLAPSED_KEY = 'graphcreator:sidebar-collapsed'
export const SIDEBAR_WIDTH_KEY = 'graphcreator:sidebar-width'
export const SIDE_PANEL_COLLAPSED_KEY = 'graphcreator:side-panel-collapsed'
export const SIDE_PANEL_WIDTH_KEY = 'graphcreator:side-panel-width'
export const LESSON_PANEL_WIDTH_KEY = 'graphcreator:lesson-panel-width'

function readFlag(
  storage: Pick<Storage, 'getItem'> | null,
  key: string,
): boolean {
  if (storage === null) return false
  try {
    return storage.getItem(key) === '1'
  } catch {
    return false
  }
}

function writeFlag(
  storage: Pick<Storage, 'setItem'> | null,
  key: string,
  on: boolean,
): void {
  if (storage === null) return
  try {
    storage.setItem(key, on ? '1' : '0')
  } catch {}
}

const LAST_WELCOME_SLIDE = 3

export interface UiState {
  tool: Tool
  connectFrom: string | null
  welcomeOpen: boolean
  welcomeSlide: number
  autosave: AutosaveStatus
  setTool(tool: Tool): void
  pickConnectSource(nodeId: string | null): void
  openWelcome(): void
  closeWelcome(): void
  setWelcomeSlide(index: number): void
  setAutosave(status: AutosaveStatus): void
  sidePanelTab: SidePanelTab
  analysisOn: Record<AnalysisKey, boolean>
  hoverNodeIds: string[]
  setSidePanelTab(tab: SidePanelTab): void
  setAnalysisOn(key: AnalysisKey, on: boolean): void
  setHoverNodeIds(ids: string[]): void
  dagittyDetails: boolean
  setDagittyDetails(on: boolean): void
  simulationOpen: boolean
  setSimulationOpen(open: boolean): void
  sidebarCollapsed: boolean
  sidebarWidth: number
  setSidebar(collapsed: boolean, width: number): void
  sidePanelCollapsed: boolean
  sidePanelWidth: number
  setSidePanel(collapsed: boolean, width: number): void
  lessonPanelWidth: number
  setLessonPanelWidth(width: number): void
  lessonsOpen: boolean
  openLessons(): void
  closeLessons(): void
  namePreview: { id: string; name: string } | null
  setNamePreview(preview: { id: string; name: string } | null): void
  display: DisplayOptions
  setDisplay(key: DisplayKey, on: boolean): void
}

export const useUiStore = create<UiState>()((set, get) => ({
  tool: 'select',
  connectFrom: null,
  welcomeOpen: false,
  welcomeSlide: 0,
  autosave: 'on',
  sidePanelTab: 'edit',
  analysisOn: readAnalysisOn(safeLocalStorage()),
  hoverNodeIds: [],
  dagittyDetails: readDagittyDetails(safeLocalStorage()),
  simulationOpen: readSimulationOpen(safeLocalStorage()),
  sidebarCollapsed: readFlag(safeLocalStorage(), SIDEBAR_COLLAPSED_KEY),
  sidebarWidth: readPx(
    safeLocalStorage(),
    SIDEBAR_WIDTH_KEY,
    SIDEBAR_DEFAULT_PX,
    SIDEBAR_MIN_PX,
    PANEL_MAX_PX,
  ),
  lessonPanelWidth: readPx(
    safeLocalStorage(),
    LESSON_PANEL_WIDTH_KEY,
    LESSON_PANEL_DEFAULT_PX,
    LESSON_PANEL_MIN_PX,
    PANEL_MAX_PX,
  ),
  sidePanelCollapsed: readFlag(safeLocalStorage(), SIDE_PANEL_COLLAPSED_KEY),
  sidePanelWidth: readPx(
    safeLocalStorage(),
    SIDE_PANEL_WIDTH_KEY,
    SIDE_PANEL_DEFAULT_PX,
    SIDE_PANEL_MIN_PX,
    PANEL_MAX_PX,
  ),
  lessonsOpen: false,
  namePreview: null,
  display: readDisplay(safeLocalStorage()),

  setTool(tool) {
    set({ tool, connectFrom: null })
  },

  pickConnectSource(nodeId) {
    set({ connectFrom: nodeId })
  },

  openWelcome() {
    set({ welcomeOpen: true, welcomeSlide: 0 })
  },

  closeWelcome() {
    set({ welcomeOpen: false })
  },

  setWelcomeSlide(index) {
    set({
      welcomeSlide: Math.min(LAST_WELCOME_SLIDE, Math.max(0, index)),
    })
  },

  setAutosave(status) {
    set({ autosave: status })
  },

  setSidePanelTab(tab) {
    set({ sidePanelTab: tab })
  },

  setAnalysisOn(key, on) {
    const analysisOn = { ...get().analysisOn, [key]: on }
    writeAnalysisOn(safeLocalStorage(), analysisOn)
    set({ analysisOn })
  },

  setHoverNodeIds(ids) {
    set({ hoverNodeIds: ids })
  },

  setDagittyDetails(on) {
    writeDagittyDetails(safeLocalStorage(), on)
    set({ dagittyDetails: on })
  },

  setSidebar(collapsed, width) {
    const px = clampPx(width, SIDEBAR_MIN_PX, PANEL_MAX_PX)
    if (collapsed === get().sidebarCollapsed && px === get().sidebarWidth) {
      return
    }
    writeFlag(safeLocalStorage(), SIDEBAR_COLLAPSED_KEY, collapsed)
    writePx(safeLocalStorage(), SIDEBAR_WIDTH_KEY, px)
    set({ sidebarCollapsed: collapsed, sidebarWidth: px })
  },
  setLessonPanelWidth(width) {
    const px = clampPx(width, LESSON_PANEL_MIN_PX, PANEL_MAX_PX)
    if (px === get().lessonPanelWidth) return
    writePx(safeLocalStorage(), LESSON_PANEL_WIDTH_KEY, px)
    set({ lessonPanelWidth: px })
  },
  setSidePanel(collapsed, width) {
    const px = clampPx(width, SIDE_PANEL_MIN_PX, PANEL_MAX_PX)
    if (collapsed === get().sidePanelCollapsed && px === get().sidePanelWidth) {
      return
    }
    writeFlag(safeLocalStorage(), SIDE_PANEL_COLLAPSED_KEY, collapsed)
    writePx(safeLocalStorage(), SIDE_PANEL_WIDTH_KEY, px)
    set({ sidePanelCollapsed: collapsed, sidePanelWidth: px })
  },
  setSimulationOpen(open) {
    writeSimulationOpen(safeLocalStorage(), open)
    set({ simulationOpen: open })
  },

  openLessons() {
    set({ lessonsOpen: true })
  },

  closeLessons() {
    set({ lessonsOpen: false })
  },

  setNamePreview(preview) {
    set({ namePreview: preview })
  },

  setDisplay(key, on) {
    const display = { ...get().display, [key]: on }
    writeDisplay(safeLocalStorage(), display)
    set({ display })
  },
}))
