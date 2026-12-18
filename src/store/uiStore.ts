import { create } from 'zustand'
import {
  DISPLAY_DEFAULTS,
  DISPLAY_KEYS,
  type DisplayKey,
  type DisplayOptions,
} from '@/lib/display'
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
