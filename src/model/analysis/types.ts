import type { Graph } from '../graph'

export type NodeSet = string[]

export interface Roles {
  x: NodeSet
  y: NodeSet
  s: NodeSet
  z: NodeSet
  latent: NodeSet
  observed: NodeSet
}

export function rolesOf(graph: Graph): Roles {
  const roles: Roles = { x: [], y: [], s: [], z: [], latent: [], observed: [] }
  for (const node of graph.nodes) {
    if (node.role === 'latent') roles.latent.push(node.id)
    else roles.observed.push(node.id)
    if (node.role === 'exposure') roles.x.push(node.id)
    else if (node.role === 'outcome') roles.y.push(node.id)
    else if (node.role === 'selected') roles.s.push(node.id)
    else if (node.role === 'adjusted') roles.z.push(node.id)
  }
  return roles
}

export interface AdjustmentResult {
  sets: NodeSet[]
  truncated: boolean
  zSufficient: boolean
  zForbidden: NodeSet
  selectionBias: boolean
}

export type PathKind = 'causal' | 'biasing'

export interface PathInfo {
  nodes: string[]
  kind: PathKind
  open: boolean
}

export interface PathsResult {
  paths: PathInfo[]
  truncated: boolean
  causalEdges: string[]
  biasingEdges: string[]
}

export interface Independence {
  a: string
  b: string
  given: NodeSet
}

export interface Instrument {
  instrument: string
  given: NodeSet
}

export type AnalysisStatus = 'ok' | 'no-exposure-or-outcome'

export interface Analysis {
  status: AnalysisStatus
  roles: Roles
  adjustment: AdjustmentResult | null
  paths: PathsResult | null
  independencies: Independence[]
  instruments: Instrument[] | 'needs-single'
}

export const MAX_SETS = 100
export const PATH_LIMIT = 500
