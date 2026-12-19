import { toBnlearn } from './bnlearn'
import { parseDagitty, toDagitty } from './dagitty'
import { parseDot, toDot } from './dot'
import { parseGml, toGml } from './gml'
import type { Graph } from './graph'
import { toMermaid } from './mermaid'
import { parseNetworkx, toNetworkx } from './networkx'
import type { Result } from './result'
import { toTetrad } from './tetrad'
import { fileSlug, parseYaml, toYaml } from './yaml'

export type GraphFormat = 'yaml' | 'dagitty' | 'gml' | 'dot' | 'networkx'
export type ExportFormat = GraphFormat | 'bnlearn' | 'tetrad' | 'mermaid'

export const EXPORT_FORMATS: readonly ExportFormat[] = [
  'yaml',
  'dagitty',
  'gml',
  'dot',
  'networkx',
  'bnlearn',
  'tetrad',
  'mermaid',
]

export const EXPORT_FILES: Record<
  ExportFormat,
  { label: string; extension: string; mime: string }
> = {
  yaml: {
    label: 'GraphCreator',
    extension: '.dag.yaml',
    mime: 'application/yaml',
  },
  dagitty: { label: 'DAGitty', extension: '.dagitty.txt', mime: 'text/plain' },
  gml: { label: 'GML', extension: '.gml', mime: 'text/plain' },
  dot: { label: 'DOT', extension: '.dot', mime: 'text/vnd.graphviz' },
  networkx: {
    label: 'networkx JSON',
    extension: '.json',
    mime: 'application/json',
  },
  bnlearn: { label: 'bnlearn', extension: '.bnlearn.txt', mime: 'text/plain' },
  tetrad: { label: 'Tetrad', extension: '.tetrad.txt', mime: 'text/plain' },
  mermaid: { label: 'Mermaid', extension: '.mmd', mime: 'text/plain' },
}

export function exportText(
  graph: Graph,
  format: ExportFormat,
  opts: { details?: boolean } = {},
): string {
  switch (format) {
    case 'yaml':
      return toYaml(graph)
    case 'dagitty':
      return toDagitty(graph, { details: opts.details ?? false })
    case 'gml':
      return toGml(graph)
    case 'dot':
      return toDot(graph)
    case 'networkx':
      return toNetworkx(graph)
    case 'bnlearn':
      return toBnlearn(graph)
    case 'tetrad':
      return toTetrad(graph)
    case 'mermaid':
      return toMermaid(graph)
  }
}

export function exportFileName(
  graphName: string | undefined,
  format: ExportFormat,
): string {
  return `${fileSlug(graphName)}${EXPORT_FILES[format].extension}`
}

const YAML_KEY = /^(schema|name|nodes|edges)\s*:/m

function isNetworkxJson(text: string): boolean {
  if (!text.trimStart().startsWith('{')) return false
  try {
    const data: unknown = JSON.parse(text)
    return (
      typeof data === 'object' &&
      data !== null &&
      Array.isArray((data as { nodes?: unknown }).nodes)
    )
  } catch {
    return false
  }
}

function withoutHashComments(text: string): string {
  return text.replace(/^(?:[ \t]*(?:#[^\n]*)?(?:\r?\n|$))*/, '')
}

function withoutDotComments(text: string): string {
  let rest = text
  for (;;) {
    const next = rest
      .replace(/^\s+/, '')
      .replace(/^\/\/[^\n]*/, '')
      .replace(/^\/\*[\s\S]*?\*\//, '')
      .replace(/^#[^\n]*/, '')
    if (next === rest) return rest
    rest = next
  }
}

export function detectFormat(text: string, fileName?: string): GraphFormat {
  if (fileName !== undefined) {
    if (/\.ya?ml$/i.test(fileName)) return 'yaml'
    if (/\.gml$/i.test(fileName)) return 'gml'
    if (/\.(dot|gv)$/i.test(fileName)) return 'dot'
    if (/\.json$/i.test(fileName)) return 'networkx'
  }
  if (isNetworkxJson(text)) return 'networkx'
  if (/^\s*graph\s*\[/.test(withoutHashComments(text))) return 'gml'
  if (/^(strict\s+)?digraph\b/i.test(withoutDotComments(text))) return 'dot'
  return YAML_KEY.test(text) ? 'yaml' : 'dagitty'
}

export function parseGraphText(text: string, fileName?: string): Result<Graph> {
  switch (detectFormat(text, fileName)) {
    case 'yaml':
      return parseYaml(text)
    case 'dagitty':
      return parseDagitty(text)
    case 'gml':
      return parseGml(text)
    case 'dot':
      return parseDot(text)
    case 'networkx':
      return parseNetworkx(text)
  }
}
