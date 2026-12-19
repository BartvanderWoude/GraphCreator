import {
  Document,
  isMap,
  isScalar,
  isSeq,
  LineCounter,
  parseDocument,
  Scalar,
  visit,
  type Node as YamlNode,
} from 'yaml'
import type { core } from 'zod'
import type { GEdge, GNode, Graph, NodeCode } from './graph'
import { newId } from './graph'
import { autoLayout } from './layout'
import type { Issue, Result } from './result'
import {
  FORMS,
  fromVarType,
  GraphFileSchema,
  KNOWN_SCHEMAS,
  SCHEMA_ID,
  STRENGTHS,
  type EdgeSign,
} from './schema'
import { signLevelsNode } from './simulation'
import { validateGraph } from './validate'

const LAYOUT_WARNING =
  'Some nodes had no position, so the graph was laid out automatically.'

type Path = (string | number)[]

function valueAt(data: unknown, path: readonly PropertyKey[]): unknown {
  let cur = data
  for (const key of path) {
    if (cur === null || typeof cur !== 'object') return undefined
    cur = (cur as Record<PropertyKey, unknown>)[key]
  }
  return cur
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

class Lines {
  private readonly doc: Document.Parsed
  private readonly counter: LineCounter

  constructor(doc: Document.Parsed, counter: LineCounter) {
    this.doc = doc
    this.counter = counter
  }

  at(offset: number): number {
    return this.counter.linePos(offset).line
  }

  private node(path: Path): unknown {
    return path.length === 0 ? this.doc.contents : this.doc.getIn(path, true)
  }

  of(path: Path): number | undefined {
    for (let k = path.length; k >= 0; k--) {
      const node = this.node(path.slice(0, k)) as YamlNode | undefined
      if (node?.range) return this.at(node.range[0])
    }
    return undefined
  }

  ofKey(path: Path, key: string): number | undefined {
    const map = this.node(path)
    if (isMap(map)) {
      for (const pair of map.items) {
        if (isScalar(pair.key) && pair.key.value === key && pair.key.range) {
          return this.at(pair.key.range[0])
        }
      }
    }
    return this.of(path)
  }
}

function subjectOf(raw: unknown, path: Path): string | null {
  const [list, index] = path
  if (typeof index !== 'number') return null
  const entry = valueAt(raw, [list, index])
  const text = (key: string) => {
    const v = isRecord(entry) ? entry[key] : undefined
    return typeof v === 'string' && v.trim() !== '' ? v.trim() : null
  }
  if (list === 'nodes') {
    const name = text('name')
    return name ? `Node "${name}"` : `Node ${index + 1}`
  }
  if (list === 'edges') {
    const from = text('from')
    const to = text('to')
    return from && to ? `Edge from "${from}" to "${to}"` : `Edge ${index + 1}`
  }
  return null
}

function fieldName(field: Path): string {
  const last = field[field.length - 1]
  if (typeof last === 'number' && field.length > 1) {
    return `item ${last + 1} of ${field.slice(0, -1).join('.')}`
  }
  return field.join('.')
}

function expectedText(expected: string): string {
  switch (expected) {
    case 'string':
      return 'text'
    case 'number':
      return 'a number'
    case 'array':
      return 'a list'
    case 'object':
      return 'a map of fields'
    default:
      return `of type ${expected}`
  }
}

function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1)
}

const SIMULATION_MESSAGES: Record<string, string> = {
  shares: 'shares must be a list of numbers.',
  form: `form must be one of ${FORMS.join(', ')}.`,
  sign: 'sign must be positive or negative, or a map from levels to positive or negative.',
  strength: `strength must be one of ${STRENGTHS.join(', ')}.`,
}

function zodIssues(issue: core.$ZodIssue, raw: unknown, lines: Lines): Issue[] {
  const path = issue.path.filter(
    (k): k is string | number => typeof k !== 'symbol',
  )
  const subject = subjectOf(raw, path)
  const field = subject ? path.slice(2) : path
  const name = fieldName(field)
  const dotted = path.join('.')
  const sentence = (body: string) =>
    subject ? `${subject}: ${body}` : capitalize(body)

  if (issue.code === 'unrecognized_keys') {
    return issue.keys.map((key) => {
      let message: string
      if (path.length === 0) message = `Unknown field "${key}" at top level.`
      else if (subject && field.length === 0)
        message = `${subject}: unknown field "${key}".`
      else if (subject)
        message = `${subject}: unknown field "${key}" in ${name}.`
      else message = `Unknown field "${key}" in ${dotted}.`
      return {
        message,
        path: [...path, key].join('.'),
        line: lines.ofKey(path, key),
      }
    })
  }

  const simulation = SIMULATION_MESSAGES[String(field[0])]
  if (subject && simulation) {
    const fieldPath = path.slice(0, 3)
    return [
      {
        message: `${subject}: ${simulation}`,
        path: fieldPath.join('.'),
        line: lines.of(fieldPath),
      },
    ]
  }

  let message: string
  if (field[0] === 'pos' && field.length <= 2) {
    message = sentence('pos must be a list of two numbers, like [0, 0].')
  } else if (issue.code === 'invalid_value') {
    message = sentence(
      `${name} must be one of ${issue.values.map(String).join(', ')}.`,
    )
  } else if (issue.code === 'invalid_type') {
    if (field.length === 0 && subject) {
      message = `${subject} must be ${expectedText(issue.expected)}.`
    } else if (valueAt(raw, path) === undefined) {
      message = sentence(`${name} is missing.`)
    } else {
      message = sentence(`${name} must be ${expectedText(issue.expected)}.`)
    }
  } else {
    const body = issue.message.replace(/\.$/, '')
    message = sentence(name ? `${name}: ${body}.` : `${body}.`)
  }
  return [{ message, path: dotted || undefined, line: lines.of(path) }]
}

function readSign(sign: EdgeSign | undefined): EdgeSign | undefined {
  if (sign === undefined || typeof sign === 'string') return sign
  const entries = Object.entries(sign)
  return entries.length === 0 ? undefined : Object.fromEntries(entries)
}

function optionalText(value: string | undefined): string | undefined {
  return value === undefined || value.trim() === '' ? undefined : value
}

const OLD_SCHEMA = 'graphcreator/0.1'

function upgradeNode(node: unknown): unknown {
  if (!isRecord(node) || !('var_type' in node)) return node
  const mapped = fromVarType(node.var_type)
  if (mapped === null) return node
  const out: Record<string, unknown> = {}
  for (const [key, value] of Object.entries(node)) {
    if (key === 'var_type') {
      out.type = mapped.type
      if (mapped.subtype !== undefined) out.subtype = mapped.subtype
    } else {
      out[key] = value
    }
  }
  return out
}

export function upgradeFile(data: unknown): unknown {
  if (!isRecord(data) || data.schema !== OLD_SCHEMA) return data
  const out: Record<string, unknown> = { ...data, schema: SCHEMA_ID }
  if (Array.isArray(data.nodes)) out.nodes = data.nodes.map(upgradeNode)
  return out
}

const NEW_NODE_KEYS = ['type', 'subtype']

function oldFileNewKeys(data: unknown): core.$ZodIssue[] {
  if (!isRecord(data) || data.schema !== OLD_SCHEMA) return []
  if (!Array.isArray(data.nodes)) return []
  return data.nodes.flatMap((node, index): core.$ZodIssue[] => {
    if (!isRecord(node)) return []
    const keys = NEW_NODE_KEYS.filter((key) => key in node)
    if (keys.length === 0) return []
    return [
      {
        code: 'unrecognized_keys',
        keys,
        path: ['nodes', index],
        input: node,
        message: '',
      },
    ]
  })
}

export function parseYaml(text: string): Result<Graph> {
  const counter = new LineCounter()
  const doc = parseDocument(text, {
    lineCounter: counter,
    prettyErrors: false,
  })
  const lines = new Lines(doc, counter)
  if (doc.errors.length > 0) {
    return {
      ok: false,
      errors: doc.errors.map((e) => ({
        message: `The file is not valid YAML: ${e.message.replace(/\.$/, '')}.`,
        line: lines.at(e.pos[0]),
      })),
    }
  }
  const original: unknown = doc.toJS()
  const raw: unknown = upgradeFile(original)

  if (!isRecord(raw) || raw.schema === undefined || raw.schema === null) {
    return {
      ok: false,
      errors: [
        {
          message:
            'This file has no "schema" line, so it is not a GraphCreator file.',
          line: 1,
        },
      ],
    }
  }
  if (!(KNOWN_SCHEMAS as readonly unknown[]).includes(raw.schema)) {
    return {
      ok: false,
      errors: [
        {
          message: `This file uses format "${String(raw.schema)}", which this version of GraphCreator cannot read.`,
          path: 'schema',
          line: lines.of(['schema']),
        },
      ],
    }
  }

  const parsed = GraphFileSchema.safeParse(raw)
  const oldKeys = oldFileNewKeys(original)
  if (!parsed.success || oldKeys.length > 0) {
    const seen = new Set<string>()
    const errors = [...oldKeys, ...(parsed.error?.issues ?? [])]
      .flatMap((i) => zodIssues(i, raw, lines))
      .filter((issue) => {
        const key = `${issue.path ?? ''}\n${issue.message}`
        if (seen.has(key)) return false
        seen.add(key)
        return true
      })
    return { ok: false, errors }
  }
  const file = parsed.data

  const nodes: GNode[] = []
  const idByName = new Map<string, string>()
  for (const n of file.nodes) {
    const node: GNode = {
      id: newId(
        'n',
        nodes.map((x) => x.id),
      ),
      name: n.name.trim(),
      role: n.role,
      pos: n.pos ? { x: n.pos[0], y: n.pos[1] } : { x: 0, y: 0 },
    }
    if (n.type !== undefined) node.type = n.type
    if (n.subtype !== undefined) node.subtype = n.subtype
    if (n.levels !== undefined) node.levels = [...n.levels]
    if (n.shares !== undefined) node.shares = [...n.shares]
    if (n.form !== undefined) node.form = n.form
    const description = optionalText(n.description)
    if (description !== undefined) node.description = description
    const unit = optionalText(n.unit)
    if (unit !== undefined) node.unit = unit
    const unitLabel = optionalText(n.unit_label)
    if (unitLabel !== undefined) node.unitLabel = unitLabel
    if (n.codes !== undefined && n.codes.length > 0) {
      node.codes = n.codes.map((c) => {
        const code: NodeCode = { system: c.system.trim(), code: c.code.trim() }
        const display = optionalText(c.display)
        if (display !== undefined) code.display = display
        const version = optionalText(c.version)
        if (version !== undefined) code.version = version
        return code
      })
    }
    nodes.push(node)
    if (!idByName.has(node.name)) idByName.set(node.name, node.id)
  }

  const edges: GEdge[] = []
  const refErrors: Issue[] = []
  file.edges.forEach((e, i) => {
    const from = e.from.trim()
    const to = e.to.trim()
    const source = idByName.get(from)
    const target = idByName.get(to)
    for (const [key, name, id] of [
      ['from', from, source],
      ['to', to, target],
    ] as const) {
      if (id === undefined) {
        refErrors.push({
          message: `The edge from "${from}" to "${to}" refers to "${name}", but there is no node with that name.`,
          path: `edges.${i}.${key}`,
          line: lines.of(['edges', i, key]),
        })
      }
    }
    if (source === undefined || target === undefined) return
    const edge: GEdge = {
      id: newId(
        'e',
        edges.map((x) => x.id),
      ),
      source,
      target,
      evidence: [...e.evidence],
    }
    const note = optionalText(e.note)
    if (note !== undefined) edge.note = note
    const sign = readSign(e.sign)
    if (sign !== undefined) edge.sign = sign
    if (e.strength !== undefined) edge.strength = e.strength
    edges.push(edge)
  })

  let graph: Graph = { nodes, edges }
  const name = optionalText(file.name)
  if (name !== undefined) graph.name = name
  if (file.locked === true) graph.locked = true

  const { errors: graphErrors, warnings } = validateGraph(graph)
  const cycleAt = graphErrors.findIndex((e) =>
    e.message.startsWith('The graph has a cycle'),
  )
  const errors =
    cycleAt === -1
      ? [...graphErrors, ...refErrors]
      : [
          ...graphErrors.slice(0, cycleAt),
          ...refErrors,
          ...graphErrors.slice(cycleAt),
        ]

  if (errors.length > 0) return { ok: false, errors }

  const layoutWarnings: Issue[] = []
  if (file.nodes.some((n) => n.pos === undefined)) {
    graph = autoLayout(graph)
    layoutWarnings.push({ message: LAYOUT_WARNING })
  }

  return { ok: true, value: graph, warnings: [...layoutWarnings, ...warnings] }
}

function roundPx(v: number): number {
  return Math.round(v) || 0
}

function noNegativeZero(v: number): number {
  return Object.is(v, -0) ? 0 : v
}

const YAML11_NON_STRING = new RegExp(
  '^(?:' +
    [
      'y|Y|yes|Yes|YES|n|N|no|No|NO|true|True|TRUE|false|False|FALSE|on|On|ON|off|Off|OFF',
      '~|null|Null|NULL',
      '[-+]?0b[01_]+',
      '[-+]?0o?[0-7_]+',
      '[-+]?(?:0|[1-9][0-9_]*)',
      '[-+]?0x[0-9a-fA-F_]+',
      '[-+]?[1-9][0-9_]*(?::[0-5]?[0-9])+',
      '[-+]?[0-9][0-9_]*\\.[0-9_]*(?:[eE][-+]?[0-9]+)?',
      '[-+]?\\.[0-9_]+(?:[eE][-+]?[0-9]+)?',
      '[-+]?[0-9][0-9_]*(?::[0-5]?[0-9])+\\.[0-9_]*',
      '[-+]?\\.(?:inf|Inf|INF)',
      '\\.(?:nan|NaN|NAN)',
      '[0-9]{4}-[0-9]{2}-[0-9]{2}',
      '[0-9]{4}-[0-9]{1,2}-[0-9]{1,2}(?:[Tt]|[ \\t]+)[0-9]{1,2}:[0-9]{2}:[0-9]{2}(?:\\.[0-9]*)?(?:[ \\t]*(?:Z|[-+][0-9]{1,2}(?::[0-9]{2})?))?',
      '<<|=',
    ].join('|') +
    ')$',
)

function isYaml11NonString(text: string): boolean {
  return YAML11_NON_STRING.test(text)
}

export function toYaml(graph: Graph): string {
  const nameById = new Map(graph.nodes.map((n) => [n.id, n.name]))
  const doc = new Document({})
  const writeSign = (g: Graph, e: GEdge) => {
    const sign = e.sign
    if (sign === undefined || typeof sign === 'string') return sign
    const entries = new Map(Object.entries(sign))
    if (entries.size === 0) return undefined
    const ordered = new Map<string, unknown>()
    for (const level of signLevelsNode(g, e)?.levels ?? []) {
      const value = entries.get(level)
      if (value !== undefined && !ordered.has(level)) ordered.set(level, value)
    }
    for (const [key, value] of entries) {
      if (!ordered.has(key)) ordered.set(key, value)
    }
    const map = doc.createNode(ordered)
    map.flow = true
    return map
  }
  const flow = (items: unknown[], quote = false) => {
    const seq = doc.createNode(items)
    seq.flow = true
    if (quote && isSeq(seq)) {
      for (const item of seq.items) {
        if (isScalar(item)) item.type = Scalar.QUOTE_DOUBLE
      }
    }
    return seq
  }
  const codeList = (codes: NodeCode[]) => {
    const seq = doc.createNode(
      codes.map((c) => {
        const out: Record<string, unknown> = { system: c.system, code: c.code }
        if (c.display !== undefined) out.display = c.display
        if (c.version !== undefined) out.version = c.version
        return out
      }),
    )
    if (isSeq(seq)) {
      for (const item of seq.items) {
        if (isMap(item)) item.flow = true
      }
    }
    return seq
  }

  const file: Record<string, unknown> = { schema: SCHEMA_ID }
  if (graph.name !== undefined) file.name = graph.name
  if (graph.locked) file.locked = true
  file.nodes = graph.nodes.map((n) => {
    const out: Record<string, unknown> = { name: n.name }
    if (n.role !== 'other') out.role = n.role
    if (n.type !== undefined) out.type = n.type
    if (n.subtype !== undefined) out.subtype = n.subtype
    if (n.levels !== undefined) out.levels = flow(n.levels)
    if (n.shares !== undefined) out.shares = flow(n.shares.map(noNegativeZero))
    if (n.description !== undefined) out.description = n.description
    if (n.codes !== undefined && n.codes.length > 0) {
      out.codes = codeList(n.codes)
    }
    if (n.unit !== undefined) out.unit = n.unit
    if (n.unitLabel !== undefined) out.unit_label = n.unitLabel
    if (n.form !== undefined) out.form = n.form
    out.pos = flow([roundPx(n.pos.x), roundPx(n.pos.y)])
    return out
  })
  file.edges = graph.edges.flatMap((e) => {
    const from = nameById.get(e.source)
    const to = nameById.get(e.target)
    if (from === undefined || to === undefined) return []
    const out: Record<string, unknown> = { from, to }
    const sign = writeSign(graph, e)
    if (sign !== undefined) out.sign = sign
    if (e.strength !== undefined) out.strength = e.strength
    if (e.evidence.length > 0) out.evidence = flow(e.evidence, true)
    if (e.note !== undefined) out.note = e.note
    return [out]
  })
  doc.contents = doc.createNode(file)
  visit(doc, {
    Scalar(_key, node) {
      if (typeof node.value === 'string' && isYaml11NonString(node.value)) {
        node.type = Scalar.QUOTE_DOUBLE
      }
    },
  })
  return doc.toString({ flowCollectionPadding: false, lineWidth: 0 })
}

export function fileSlug(name?: string): string {
  const slug = (name ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return slug || 'graph'
}
