import { useEffect } from 'react'
import { ReactFlowProvider } from '@xyflow/react'
import { Canvas } from '@/components/Canvas'
import { CanvasControls } from '@/components/CanvasControls'
import { FileActionsProvider } from '@/components/FileActions'
import { GraphHeader } from '@/components/GraphHeader'
import { LessonPanel } from '@/components/LessonPanel'
import { SavedIndicator } from '@/components/SavedIndicator'
import { LessonsDialog } from '@/components/LessonsDialog'
import { SharedGraphDialog } from '@/components/SharedGraphDialog'
import { SidePanel } from '@/components/SidePanel'
import { Sidebar } from '@/components/Sidebar'
import { useToolShortcuts } from '@/components/useToolShortcuts'
import { WelcomeDialog } from '@/components/WelcomeDialog'
import { Toaster } from '@/components/ui/sonner'
import { useGraphStore } from '@/store/graphStore'
import { useLessonStore } from '@/store/lessonStore'
import { useLookupStore } from '@/store/lookupStore'

function checkCodes(): void {
  if (useLessonStore.getState().active !== null) return
  useLookupStore.getState().checkGraph(useGraphStore.getState().graph)
}

function useCodeLookups(): void {
  useEffect(() => {
    checkCodes()
    const stopGraph = useGraphStore.subscribe((state, before) => {
      if (state.graph !== before.graph) checkCodes()
    })
    const stopLesson = useLessonStore.subscribe((state, before) => {
      if (state.active === null && before.active !== null) checkCodes()
    })
    const retry = () => {
      useLookupStore.getState().retryUnchecked()
      checkCodes()
    }
    window.addEventListener('online', retry)
    return () => {
      stopGraph()
      stopLesson()
      window.removeEventListener('online', retry)
    }
  }, [])
}

function App() {
  useToolShortcuts()
  useCodeLookups()
  return (
    <ReactFlowProvider>
      <FileActionsProvider>
        <div data-shell="" className="flex h-full bg-background">
          <Sidebar />
          <LessonPanel />
          <div
            data-centre=""
            className="flex min-h-0 min-w-60 flex-1 shrink-0 flex-col"
          >
            <GraphHeader />
            <main
              aria-label="Canvas"
              className="relative mx-5 mb-5 flex min-h-0 min-w-0 flex-1 border border-border"
            >
              <Canvas />
              <CanvasControls />
              <SavedIndicator />
            </main>
          </div>
          <SidePanel />
        </div>
      </FileActionsProvider>
      <WelcomeDialog />
      <LessonsDialog />
      <SharedGraphDialog />
      <Toaster />
    </ReactFlowProvider>
  )
}

export default App
