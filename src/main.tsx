import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { offerSharedGraph } from './components/SharedGraphDialog'
import { decodeShare, SHARE_PREFIX } from './lib/shareLink'
import { hasBeenWelcomed, safeLocalStorage } from './lib/welcome'
import { startAutosave } from './store/autosave'
import { applyTheme, useThemeStore } from './store/themeStore'
import { useUiStore } from './store/uiStore'

startAutosave(safeLocalStorage())

applyTheme(useThemeStore.getState().theme)

const shareHash = location.hash.startsWith(SHARE_PREFIX) ? location.hash : null
if (shareHash !== null) {
  history.replaceState(history.state, '', location.pathname + location.search)
  void decodeShare(shareHash).then((result) => {
    if (result) offerSharedGraph(result)
  })
}

if (shareHash === null && !hasBeenWelcomed(safeLocalStorage())) {
  useUiStore.getState().openWelcome()
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
