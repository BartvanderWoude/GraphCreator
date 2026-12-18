import { createContext, useContext } from 'react'
import type { ExportFormat } from '@/model/fileFormat'
import type { Issue } from '@/model/result'

export interface FileActions {
  warnings: Issue[]
  newGraph(): void
  openGraphDialog(): void
  openCode(format: ExportFormat): void
  openExport(): void
  share(): void
  showWarnings(): void
}

export const FileActionsContext = createContext<FileActions | null>(null)

export function useFileActions(): FileActions {
  const actions = useContext(FileActionsContext)
  if (actions === null) throw new Error('FileActionsProvider is missing')
  return actions
}

export function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}
