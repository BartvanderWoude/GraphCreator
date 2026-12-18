import { toast } from 'sonner'
import { parseYaml, toYaml } from '@/model/yaml'
import { useGraphStore } from '@/store/graphStore'
import { useLessonStore } from '@/store/lessonStore'
import { useUiStore, type AutosaveStatus } from '@/store/uiStore'

export const AUTOSAVE_KEY = 'graphcreator:current'

export const AUTOSAVE_DELAY_MS = 500

export const RESTORE_FAILED_MESSAGE = 'Could not restore the previous graph.'

export const OTHER_TAB_MESSAGE =
  'This graph was changed in another tab. Your next change here will overwrite it.'

type AutosaveStorage = Pick<Storage, 'getItem' | 'setItem'>

const inLesson = () => useLessonStore.getState().active !== null

export function startAutosave(storage: AutosaveStorage | null): () => void {
  let writeFailed = false
  let timer: ReturnType<typeof setTimeout> | null = null

  const updateStatus = () => {
    const status: AutosaveStatus = inLesson()
      ? 'paused'
      : storage === null || writeFailed
        ? 'blocked'
        : 'on'
    if (useUiStore.getState().autosave !== status) {
      useUiStore.getState().setAutosave(status)
    }
  }

  const cancelTimer = () => {
    if (timer !== null) clearTimeout(timer)
    timer = null
  }

  const writeNow = () => {
    cancelTimer()
    if (storage === null) return
    try {
      storage.setItem(AUTOSAVE_KEY, toYaml(useGraphStore.getState().graph))
      writeFailed = false
    } catch {
      writeFailed = true
    }
    updateStatus()
  }

  const writeDue = () => {
    timer = null
    if (!inLesson()) writeNow()
  }

  if (storage !== null) restore(storage)
  updateStatus()

  const unsubscribeGraph = useGraphStore.subscribe((state, prev) => {
    if (storage === null || state.graph === prev.graph) return
    cancelTimer()
    timer = setTimeout(writeDue, AUTOSAVE_DELAY_MS)
  })

  const unsubscribeLesson = useLessonStore.subscribe((state, prev) => {
    const started = state.active !== null && prev.active === null
    if (started && timer !== null) writeNow()
    updateStatus()
  })

  const writePending = () => {
    if (timer !== null && !inLesson()) writeNow()
  }
  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden') writePending()
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key !== AUTOSAVE_KEY || event.newValue === null || inLesson()) {
      return
    }
    if (event.newValue === toYaml(useGraphStore.getState().graph)) return
    toast(OTHER_TAB_MESSAGE, { id: 'autosave-other-tab' })
  }
  const inBrowser = storage !== null && typeof window !== 'undefined'
  if (inBrowser) {
    window.addEventListener('pagehide', writePending)
    document.addEventListener('visibilitychange', onVisibilityChange)
    window.addEventListener('storage', onStorage)
  }

  return () => {
    unsubscribeGraph()
    unsubscribeLesson()
    cancelTimer()
    if (inBrowser) {
      window.removeEventListener('pagehide', writePending)
      document.removeEventListener('visibilitychange', onVisibilityChange)
      window.removeEventListener('storage', onStorage)
    }
  }
}

function restore(storage: AutosaveStorage): void {
  let text: string | null
  try {
    text = storage.getItem(AUTOSAVE_KEY)
  } catch {
    return
  }
  if (text === null || text.trim() === '') return

  let restored = false
  try {
    const result = parseYaml(text)
    if (result.ok) {
      useGraphStore.getState().replaceGraph(result.value)
      restored = true
    }
  } catch {}
  if (!restored) toast(RESTORE_FAILED_MESSAGE)
}
