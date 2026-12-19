import {
  checkCodeFormat,
  codeKey,
  isKnownSystem,
  isSystemUri,
  systemLabel,
} from './codes'
import { findCycle } from './cycle'
import type { GEdge, GNode, Graph } from './graph'
import type { Issue } from './result'
import { isLeveledType, isQuantitative } from './schema'
import {
  sharesTotal,
  signLevelMap,
  signLevelsNode,
  signShape,
} from './simulation'

export function validateGraph(graph: Graph): {
  errors: Issue[]
  warnings: Issue[]
} {
  const errors: Issue[] = []
  const warnings: Issue[] = []
  const byId = new Map(graph.nodes.map((n) => [n.id, n]))

  const seenNames = new Set<string>()
  const reportedNames = new Set<string>()
  for (const node of graph.nodes) {
    const name = node.name.trim()
    if (name === '') {
      errors.push({ message: 'A node has no name.' })
    } else if (seenNames.has(name)) {
      if (!reportedNames.has(name)) {
        errors.push({ message: `Node name "${name}" is used more than once.` })
        reportedNames.add(name)
      }
    }
    seenNames.add(name)

    if (node.levels !== undefined && !isLeveledType(node.type)) {
      errors.push({
        message: `Node "${name}" has levels, but only ordinal and nominal variables can have levels.`,
      })
    }
    if (
      (node.unit !== undefined || node.unitLabel !== undefined) &&
      !isQuantitative(node.type)
    ) {
      errors.push({
        message: `Node "${name}" has a unit, but only quantitative variables can have a unit.`,
      })
    }
    if (node.subtype !== undefined && !isQuantitative(node.type)) {
      errors.push({
        message: `Node "${name}" has a subtype, but only quantitative variables can have a subtype.`,
      })
    }
    if (node.unitLabel !== undefined && node.unit === undefined) {
      errors.push({ message: `Node "${name}" has a unit label but no unit.` })
    }
    errors.push(...shareErrors(node, name))
    errors.push(...codeErrors(node, name))

    if (node.type === undefined) {
      warnings.push({
        message: `Node "${name}" has no variable type.`,
        nodeId: node.id,
      })
    } else if (isLeveledType(node.type)) {
      const levels = node.levels ?? []
      if (levels.length < 2) {
        warnings.push({
          message: `Node "${name}" is ${node.type} but has fewer than two levels.`,
          nodeId: node.id,
        })
      }
      const dupes = [
        ...new Set(levels.filter((l, i) => levels.indexOf(l) !== i)),
      ]
      if (dupes.length > 0) {
        warnings.push({
          message: `Node "${name}" has duplicate levels (${dupes.map((d) => `"${d}"`).join(', ')}).`,
          nodeId: node.id,
        })
      }
    }
  }

  for (const node of graph.nodes) {
    warnings.push(...nodeDetailWarnings(graph, node))
  }

  const seenEdges = new Set<string>()
  let danglingEdges = false
  for (const edge of graph.edges) {
    const from = byId.get(edge.source)
    const to = byId.get(edge.target)
    if (!from || !to) {
      danglingEdges = true
      continue
    }
    if (edge.source === edge.target) {
      errors.push({ message: `Node "${from.name}" points to itself.` })
      continue
    }
    const key = `${edge.source}\u0000${edge.target}`
    if (seenEdges.has(key)) {
      errors.push({
        message: `The edge from "${from.name}" to "${to.name}" appears more than once.`,
      })
    }
    seenEdges.add(key)
  }
  for (const edge of graph.edges) {
    warnings.push(...signWarnings(graph, edge))
  }
  if (danglingEdges) {
    errors.push({ message: 'An edge refers to a node that does not exist.' })
  }

  const cycle = findCycle({
    ...graph,
    edges: graph.edges.filter(
      (e) => e.source !== e.target && byId.has(e.source) && byId.has(e.target),
    ),
  })
  if (cycle) {
    const names = cycle.map((id) => byId.get(id)!.name)
    errors.push({ message: `The graph has a cycle: ${names.join(' → ')}.` })
  }

  return { errors, warnings }
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`

function shareErrors(node: GNode, name: string): Issue[] {
  const shares = node.shares
  if (shares === undefined) return []
  const errors: Issue[] = []
  const levels = node.levels ?? []
  if (!isLeveledType(node.type) || levels.length === 0) {
    errors.push({
      message: `Node "${name}" has shares, but only ordinal and nominal variables with levels can have shares.`,
    })
  } else if (shares.length !== levels.length) {
    errors.push({
      message: `Node "${name}" has ${plural(shares.length, 'share')} for ${plural(levels.length, 'level')}.`,
    })
  }
  if (shares.some((s) => !Number.isFinite(s) || s < 0)) {
    errors.push({ message: `Node "${name}" has a negative share.` })
  }
  return errors
}

function codeErrors(node: GNode, name: string): Issue[] {
  const errors: Issue[] = []
  const seen = new Set<string>()
  const reported = new Set<string>()
  for (const code of node.codes ?? []) {
    if (!isKnownSystem(code.system) && !isSystemUri(code.system)) {
      errors.push({
        message: `Node "${name}" has a code with system "${code.system}", which is not a known code system or a URI.`,
      })
    }
    if (code.code.trim() === '') {
      errors.push({ message: `Node "${name}" has a code without a code.` })
      continue
    }
    const key = codeKey(code)
    if (seen.has(key) && !reported.has(key)) {
      errors.push({
        message: `Node "${name}" has the code ${systemLabel(code.system)} ${code.code} more than once.`,
      })
      reported.add(key)
    }
    seen.add(key)
  }
  return errors
}

function codeWarnings(node: GNode, name: string): Issue[] {
  const warnings: Issue[] = []
  const seen = new Set<string>()
  for (const code of node.codes ?? []) {
    const key = codeKey(code)
    if (code.code.trim() === '' || seen.has(key)) continue
    seen.add(key)
    const reason = checkCodeFormat(code)
    if (reason !== null) {
      warnings.push({
        message: `The ${systemLabel(code.system)} code "${code.code}" of "${name}" ${reason}.`,
        nodeId: node.id,
      })
    }
  }
  return warnings
}

function percent(total: number): string {
  const rounded = Math.round(total * 1000) / 10
  return `${rounded === 0 ? 0 : rounded}%`
}

function nodeDetailWarnings(graph: Graph, node: GNode): Issue[] {
  const warnings: Issue[] = []
  const name = node.name.trim()
  const shares = node.shares
  if (shares !== undefined && shares.every((s) => Number.isFinite(s))) {
    const total = sharesTotal(shares)
    if (Math.abs(total - 1) > 0.001) {
      warnings.push({
        message: `The shares of "${name}" add up to ${percent(total)}, not 100%.`,
        nodeId: node.id,
      })
    }
  }
  if (node.form !== undefined) {
    const ids = new Set(graph.nodes.map((n) => n.id))
    const hasCause = graph.edges.some(
      (e) => e.target === node.id && e.source !== node.id && ids.has(e.source),
    )
    if (!hasCause) {
      warnings.push({
        message: `Node "${name}" has a functional form but no causes.`,
        nodeId: node.id,
      })
    }
  }
  warnings.push(...codeWarnings(node, name))
  return warnings
}

function signWarnings(graph: Graph, edge: GEdge): Issue[] {
  const sign = edge.sign
  if (sign === undefined) return []
  const from = graph.nodes.find((n) => n.id === edge.source)
  const to = graph.nodes.find((n) => n.id === edge.target)
  if (!from || !to || from === to) return []
  const prefix = `The edge from "${from.name}" to "${to.name}"`
  const warn = (text: string): Issue => ({
    message: `${prefix} ${text}`,
    edgeId: edge.id,
  })

  const shape = signShape(graph, edge)
  if (shape === 'none') {
    return [
      warn(
        `has a sign, but "${from.name}" and "${to.name}" are both nominal with more than two levels, so a sign has no clear meaning.`,
      ),
    ]
  }
  if (shape === 'single') {
    if (typeof sign === 'string') return []
    return [
      warn(
        `has a sign per level, but neither "${from.name}" nor "${to.name}" is nominal with more than two levels. Give one sign instead.`,
      ),
    ]
  }

  const levelsNode = signLevelsNode(graph, edge)!
  const levels = levelsNode.levels ?? []
  const map = signLevelMap(graph, edge)
  if (map === undefined) {
    return [
      warn(
        `has one sign, but "${levelsNode.name}" is nominal with more than two levels. Give a sign per level instead.`,
      ),
    ]
  }
  const warnings: Issue[] = []
  const entries = Object.entries(map)
  for (const [key] of entries) {
    if (!levels.includes(key)) {
      warnings.push(
        warn(
          `has a sign for level "${key}", but "${levelsNode.name}" has no such level.`,
        ),
      )
    }
  }
  if (shape === 'child-levels') {
    const values = new Map(entries)
    const levelSigns = new Set(levels.map((level) => values.get(level)))
    if (levelSigns.size === 1 && !levelSigns.has(undefined)) {
      const [more, less] = levelSigns.has('positive')
        ? ['more', 'less']
        : ['less', 'more']
      warnings.push(
        warn(
          `makes every level of "${levelsNode.name}" ${more} likely, but their chances add up to 100%, so at least one must become ${less} likely.`,
        ),
      )
    }
  }
  return warnings
}
