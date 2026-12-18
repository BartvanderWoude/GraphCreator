export interface Issue {
  message: string
  line?: number
  path?: string
  nodeId?: string
  edgeId?: string
}

export type Result<T> =
  { ok: true; value: T; warnings: Issue[] } | { ok: false; errors: Issue[] }
