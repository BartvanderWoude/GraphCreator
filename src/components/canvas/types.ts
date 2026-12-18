import type { Edge, EdgeTypes, Node, NodeTypes } from '@xyflow/react'
import type { Tone } from '@/lib/display'
import type { Form, Role } from '@/model/schema'
import { CircleNode } from './CircleNode'
import { CircleConnectionLine, FloatingEdge } from './FloatingEdge'

export type CircleNodeData = {
  name: string
  role: Role
  untyped: boolean
  connectSource: boolean
  highlighted?: boolean
  pointer?: string
  form?: Form
  typeLetter?: string
  dashed?: boolean
}

export type FloatingEdgeData = {
  evidenceCount: number
  path?: 'causal' | 'biasing'
  sign?: 'positive' | 'negative' | 'mixed'
  tone?: Tone
  widthPx?: number
}

export type CircleFlowNode = Node<CircleNodeData, 'circle'>
export type FloatingFlowEdge = Edge<FloatingEdgeData, 'floating'>

/** Defined outside any component: https://reactflow.dev/learn/troubleshooting/common-errors */
export const nodeTypes = { circle: CircleNode } satisfies NodeTypes

export const edgeTypes = { floating: FloatingEdge } satisfies EdgeTypes

export { CircleConnectionLine }
