import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { toast } from 'sonner'
import './index.css'
import App from './App.tsx'
import { offerSharedGraph } from './components/SharedGraphDialog'
import {
  decodeShare,
  SHARE_IN_LESSON_MESSAGE,
  SHARE_PREFIX,
} from './lib/shareLink'
import { hasBeenWelcomed, safeLocalStorage } from './lib/welcome'
import { startAutosave } from './store/autosave'
import { useLessonStore } from './store/lessonStore'
import { applyTheme, useThemeStore } from './store/themeStore'
import { useUiStore } from './store/uiStore'

startAutosave(safeLocalStorage())

applyTheme(useThemeStore.getState().theme)

function takeShareHash(): boolean {
  const shareHash = location.hash
  if (!shareHash.startsWith(SHARE_PREFIX)) return false
  history.replaceState(history.state, '', location.pathname + location.search)
  if (useLessonStore.getState().active !== null) {
    toast.error(SHARE_IN_LESSON_MESSAGE)
    return true
  }
  void decodeShare(shareHash).then((result) => {
    if (result) offerSharedGraph(result)
  })
  return true
}

const openedFromShareLink = takeShareHash()
window.addEventListener('hashchange', takeShareHash)

if (!openedFromShareLink && !hasBeenWelcomed(safeLocalStorage())) {
  useUiStore.getState().openWelcome()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
