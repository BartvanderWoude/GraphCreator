import { create } from 'zustand'
import { safeLocalStorage } from '@/lib/welcome'

export type Theme = 'light' | 'dark'

export const THEME_KEY = 'graphcreator:theme'

export function readTheme(storage: Pick<Storage, 'getItem'> | null): Theme {
  if (storage === null) return 'light'
  try {
    return storage.getItem(THEME_KEY) === 'dark' ? 'dark' : 'light'
  } catch {
    return 'light'
  }
}

export function writeTheme(
  storage: Pick<Storage, 'setItem'> | null,
  theme: Theme,
): void {
  if (storage === null) return
  try {
    storage.setItem(THEME_KEY, theme)
  } catch {}
}

export function applyTheme(theme: Theme, instant = false): void {
  if (typeof document === 'undefined') return
  const root = document.documentElement
  let pause: HTMLStyleElement | null = null
  if (instant) {
    pause = document.createElement('style')
    pause.textContent = '*,*::before,*::after{transition:none!important}'
    document.head.appendChild(pause)
  }
  root.classList.toggle('dark', theme === 'dark')
  root.style.colorScheme = theme
  if (pause !== null) {
    void window.getComputedStyle(root).colorScheme
    const style = pause
    setTimeout(() => style.remove(), 1)
  }
}

interface ThemeState {
  theme: Theme
  setTheme(theme: Theme): void
}

export const useThemeStore = create<ThemeState>()((set) => ({
  theme: readTheme(safeLocalStorage()),
  setTheme(theme) {
    writeTheme(safeLocalStorage(), theme)
    applyTheme(theme, true)
    set({ theme })
  },
}))
