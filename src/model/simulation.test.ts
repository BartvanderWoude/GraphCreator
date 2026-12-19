import { describe, expect, it } from 'vitest'
import type { GEdge, GNode, Graph } from './graph'
import type { NodeType } from './schema'
import {
  equalShares,
  hasClasses,
  hasSimulationDetails,
  hasThreeOrMoreClasses,
  setLevels,
  sharesTotal,
  signBadge,
  signFits,
  signLevelMap,
  signLevelsNode,
  signShape,
  type SignShape,
} from './simulation'

function node(
  id: string,
  type?: NodeType,
  levels?: string[],
  extra: Partial<GNode> = {},
): GNode {
  const n: GNode = { id, name: id, role: 'other', pos: { x: 0, y: 0 } }
  if (type) n.type = type
  if (levels) n.levels = levels
  return { ...n, ...extra }
}

function edge(
  id: string,
  source: string,
  target: string,
  extra: Partial<GEdge> = {},
): GEdge {
  return { id, source, target, evidence: [], ...extra }
}

const ENDS = {
  cat2: () => node('x', 'nominal', ['no', 'yes']),
  cat3: () => node('x', 'nominal', ['a', 'b', 'c']),
  ord3: () => node('x', 'ordinal', ['low', 'mid', 'high']),
  quantitative: () => node('x', 'quantitative'),
  untyped: () => node('x'),
  missing: () => null,
} as const
type End = keyof typeof ENDS
const NOMINAL: Record<End, boolean> = {
  cat2: false,
  cat3: true,
  ord3: false,
  quantitative: false,
  untyped: false,
  missing: false,
}
const CLASSES: Record<End, boolean> = {
  cat2: true,
  cat3: true,
  ord3: false,
  quantitative: false,
  untyped: false,
  missing: false,
}

function pair(parent: End, child: End): { graph: Graph; edge: GEdge } {
  const nodes: GNode[] = []
  const p = ENDS[parent]()
  const c = ENDS[child]()
  if (p) nodes.push({ ...p, id: 'P', name: 'P' })
  if (c) nodes.push({ ...c, id: 'C', name: 'C' })
  const e = edge('e1', 'P', 'C')
  return { graph: { nodes, edges: [e] }, edge: e }
}

describe('hasThreeOrMoreClasses', () => {
  it('is true only for nominal nodes with three or more levels', () => {
    expect(hasThreeOrMoreClasses(node('a', 'nominal', ['a', 'b', 'c']))).toBe(
      true,
    )
    expect(
      hasThreeOrMoreClasses(node('a', 'nominal', ['a', 'b', 'c', 'd'])),
    ).toBe(true)
    expect(hasThreeOrMoreClasses(node('a', 'nominal', ['no', 'yes']))).toBe(
      false,
    )
    expect(hasThreeOrMoreClasses(node('a', 'nominal', []))).toBe(false)
    expect(hasThreeOrMoreClasses(node('a', 'nominal'))).toBe(false)
    expect(
      hasThreeOrMoreClasses(node('a', 'ordinal', ['low', 'mid', 'high'])),
    ).toBe(false)
    expect(hasThreeOrMoreClasses(node('a', 'quantitative'))).toBe(false)
    expect(hasThreeOrMoreClasses(node('a'))).toBe(false)
  })
})

describe('hasClasses', () => {
  it('is true only for nominal nodes with two or more levels', () => {
    expect(hasClasses(node('a', 'nominal', ['no', 'yes']))).toBe(true)
    expect(hasClasses(node('a', 'nominal', ['a', 'b', 'c']))).toBe(true)
    expect(hasClasses(node('a', 'nominal', ['only']))).toBe(false)
    expect(hasClasses(node('a', 'nominal', []))).toBe(false)
    expect(hasClasses(node('a', 'nominal'))).toBe(false)
    expect(hasClasses(node('a', 'ordinal', ['low', 'mid', 'high']))).toBe(false)
    expect(hasClasses(node('a', 'quantitative'))).toBe(false)
    expect(hasClasses(node('a'))).toBe(false)
  })
})

describe('signShape and signLevelsNode', () => {
  const ends = Object.keys(ENDS) as End[]
  const cases = ends.flatMap((p) => ends.map((c) => [p, c] as const))

  it.each(cases)('parent %s, child %s', (parent, child) => {
    const { graph, edge: e } = pair(parent, child)
    const expected: SignShape =
      NOMINAL[parent] && NOMINAL[child]
        ? 'none'
        : NOMINAL[child]
          ? 'child-levels'
          : CLASSES[parent]
            ? 'parent-levels'
            : 'single'
    expect(signShape(graph, e)).toBe(expected)
    const levelsNode = signLevelsNode(graph, e)
    if (expected === 'child-levels') expect(levelsNode?.id).toBe('C')
    else if (expected === 'parent-levels') expect(levelsNode?.id).toBe('P')
    else expect(levelsNode).toBeUndefined()
  })

  it('treats an edge between two missing nodes as single', () => {
    const e = edge('e1', 'gone', 'also-gone')
    expect(signShape({ nodes: [], edges: [e] }, e)).toBe('single')
    expect(signLevelsNode({ nodes: [], edges: [e] }, e)).toBeUndefined()
  })
})

describe('signBadge', () => {
  it('gives the word, the common value of a map, or mixed', () => {
    expect(signBadge('positive')).toBe('positive')
    expect(signBadge('negative')).toBe('negative')
    expect(signBadge({ a: 'negative', b: 'negative' })).toBe('negative')
    expect(signBadge({ a: 'positive' })).toBe('positive')
    expect(signBadge({ a: 'positive', b: 'negative' })).toBe('mixed')
    expect(signBadge({})).toBeUndefined()
    expect(signBadge(undefined)).toBeUndefined()
  })
})

function signed(parent: End, child: End, sign: GEdge['sign']) {
  const { graph, edge: e } = pair(parent, child)
  const withSign: GEdge = sign === undefined ? e : { ...e, sign }
  return { graph: { ...graph, edges: [withSign] }, edge: withSign }
}

describe('signLevelMap', () => {
  it('gives a stored map as it is', () => {
    const { graph, edge: e } = signed('cat3', 'quantitative', {
      a: 'positive',
      b: 'negative',
    })
    expect(signLevelMap(graph, e)).toEqual({ a: 'positive', b: 'negative' })
    const child = signed('quantitative', 'cat3', { a: 'positive' })
    expect(signLevelMap(child.graph, child.edge)).toEqual({ a: 'positive' })
    const empty = signed('cat3', 'quantitative', {})
    expect(signLevelMap(empty.graph, empty.edge)).toEqual({})
  })

  it('reads a word on a two-level cause as a sign on its second level', () => {
    const { graph, edge: e } = signed('cat2', 'quantitative', 'positive')
    expect(signLevelMap(graph, e)).toEqual({ yes: 'positive' })
    const neg = signed('cat2', 'cat2', 'negative')
    expect(signLevelMap(neg.graph, neg.edge)).toEqual({ yes: 'negative' })
  })

  it('gives undefined for a word that does not fit, another shape or no sign', () => {
    const three = signed('cat3', 'quantitative', 'positive')
    expect(signLevelMap(three.graph, three.edge)).toBeUndefined()
    const child = signed('quantitative', 'cat3', 'positive')
    expect(signLevelMap(child.graph, child.edge)).toBeUndefined()
    const single = signed('quantitative', 'quantitative', 'positive')
    expect(signLevelMap(single.graph, single.edge)).toBeUndefined()
    const none = signed('cat3', 'cat3', { a: 'positive' })
    expect(signLevelMap(none.graph, none.edge)).toBeUndefined()
    const unsigned = signed('cat3', 'quantitative', undefined)
    expect(signLevelMap(unsigned.graph, unsigned.edge)).toBeUndefined()
  })
})

describe('signFits', () => {
  it('accepts no sign on every shape', () => {
    for (const parent of ['cat2', 'cat3', 'quantitative'] as const) {
      const { graph, edge: e } = signed(parent, 'cat3', undefined)
      expect(signFits(graph, e)).toBe(true)
    }
  })

  it('wants a word on single and a map on a level shape', () => {
    const single = signed('quantitative', 'quantitative', 'positive')
    expect(signFits(single.graph, single.edge)).toBe(true)
    const singleMap = signed('quantitative', 'quantitative', { a: 'positive' })
    expect(signFits(singleMap.graph, singleMap.edge)).toBe(false)
    const parentMap = signed('cat3', 'quantitative', { a: 'positive' })
    expect(signFits(parentMap.graph, parentMap.edge)).toBe(true)
    const childWord = signed('quantitative', 'cat3', 'positive')
    expect(signFits(childWord.graph, childWord.edge)).toBe(false)
  })

  it('accepts a word on a two-level cause but not on a three-level one', () => {
    const two = signed('cat2', 'quantitative', 'positive')
    expect(signFits(two.graph, two.edge)).toBe(true)
    const three = signed('cat3', 'quantitative', 'positive')
    expect(signFits(three.graph, three.edge)).toBe(false)
  })

  it('accepts nothing on none', () => {
    const word = signed('cat3', 'cat3', 'positive')
    expect(signFits(word.graph, word.edge)).toBe(false)
    const map = signed('cat3', 'cat3', { a: 'positive' })
    expect(signFits(map.graph, map.edge)).toBe(false)
  })
})

describe('equalShares and sharesTotal', () => {
  it('gives equal shares rounded to 4 decimals, the last taking the remainder', () => {
    expect(equalShares(1)).toEqual([1])
    expect(equalShares(2)).toEqual([0.5, 0.5])
    expect(equalShares(3)).toEqual([0.3333, 0.3333, 0.3334])
    expect(equalShares(4)).toEqual([0.25, 0.25, 0.25, 0.25])
    expect(equalShares(6)).toEqual([
      0.1667, 0.1667, 0.1667, 0.1667, 0.1667, 0.1665,
    ])
    expect(equalShares(0)).toEqual([])
  })

  it('sums to 1 exactly for 1 to 4 levels', () => {
    for (const n of [1, 2, 3, 4]) expect(sharesTotal(equalShares(n))).toBe(1)
    for (let n = 1; n <= 20; n++)
      expect(sharesTotal(equalShares(n))).toBeCloseTo(1, 10)
  })

  it('adds up the shares', () => {
    expect(sharesTotal([])).toBe(0)
    expect(sharesTotal([0.6, 0.3])).toBeCloseTo(0.9, 12)
    expect(sharesTotal([0.88, 0.12])).toBe(1)
    expect(sharesTotal([2, 3])).toBe(5)
  })
})

describe('setLevels', () => {
  function graph(): Graph {
    return {
      nodes: [
        node('W', 'nominal', ['clean', 'mixed', 'dirty'], {
          shares: [0.6, 0.3, 0.1],
        }),
        node('D', 'nominal', ['no', 'yes']),
        node('S', 'ordinal', ['low', 'high']),
        node('T', 'quantitative'),
      ],
      edges: [
        edge('e1', 'D', 'W', {
          sign: { clean: 'negative', dirty: 'positive', other: 'positive' },
          strength: 'small',
        }),
        edge('e2', 'W', 'S', {
          sign: { mixed: 'positive', dirty: 'positive' },
        }),
        edge('e3', 'D', 'S', { sign: 'positive' }),
        edge('e4', 'S', 'T', { sign: { clean: 'negative' } }),
      ],
    }
  }
  const W = (g: Graph) => g.nodes.find((n) => n.id === 'W')!
  const sign = (g: Graph, id: string) => g.edges.find((e) => e.id === id)!.sign

  it('keeps shares on their levels when a level is added', () => {
    const g = setLevels(
      graph(),
      'W',
      ['clean', 'mixed', 'dirty', 'unknown'],
      [0, 1, 2, null],
    )
    expect(W(g).levels).toEqual(['clean', 'mixed', 'dirty', 'unknown'])
    expect(W(g).shares).toEqual([0.6, 0.3, 0.1, 0])
  })

  it('keeps shares on their levels when a level is removed', () => {
    const g = setLevels(graph(), 'W', ['clean', 'dirty'], [0, 2])
    expect(W(g).shares).toEqual([0.6, 0.1])
  })

  it('keeps shares on their levels when a level is renamed or moved', () => {
    const renamed = setLevels(
      graph(),
      'W',
      ['clean', 'contaminated', 'dirty'],
      [0, 1, 2],
    )
    expect(W(renamed).shares).toEqual([0.6, 0.3, 0.1])
    const moved = setLevels(
      graph(),
      'W',
      ['dirty', 'clean', 'mixed'],
      [2, 0, 1],
    )
    expect(W(moved).shares).toEqual([0.1, 0.6, 0.3])
  })

  it('gives a node without shares none', () => {
    const g0 = graph()
    const { shares: _s, ...plain } = W(g0)
    void _s
    g0.nodes[0] = plain
    const g = setLevels(g0, 'W', ['clean', 'new'], [0, null])
    expect(W(g).levels).toEqual(['clean', 'new'])
    expect('shares' in W(g)).toBe(false)
  })

  it('drops the shares when every level is removed', () => {
    const g = setLevels(graph(), 'W', [], [])
    expect(W(g).levels).toEqual([])
    expect('shares' in W(g)).toBe(false)
  })

  it('renames and drops sign-map keys on child-levels and parent-levels edges', () => {
    const g = setLevels(
      graph(),
      'W',
      ['dirty', 'clean-ish', 'new'],
      [2, 0, null],
    )
    expect(sign(g, 'e1')).toEqual({
      dirty: 'positive',
      'clean-ish': 'negative',
      other: 'positive',
    })
    expect(Object.keys(sign(g, 'e1') as object)).toEqual([
      'dirty',
      'clean-ish',
      'other',
    ])
    expect(sign(g, 'e2')).toEqual({ dirty: 'positive' })
    expect(g.edges.find((e) => e.id === 'e1')!.strength).toBe('small')
  })

  it('removes a map left empty', () => {
    const g = setLevels(
      graph(),
      'W',
      ['clean', 'brand new', 'other'],
      [0, null, null],
    )
    expect('sign' in g.edges.find((e) => e.id === 'e2')!).toBe(false)
    expect(sign(g, 'e1')).toEqual({ clean: 'negative', other: 'positive' })
  })

  it('leaves edges alone where the node is not the levels node', () => {
    const before = graph()
    const g = setLevels(before, 'W', ['a', 'b', 'c'], [null, null, null])
    expect(g.edges.find((e) => e.id === 'e3')).toBe(before.edges[2])
    expect(g.edges.find((e) => e.id === 'e4')).toBe(before.edges[3])
    const s = setLevels(before, 'S', ['clean', 'x'], [null, null])
    expect(s.edges).toEqual(before.edges)
  })

  it('uses the shape on the old graph', () => {
    const g = setLevels(graph(), 'W', ['spotless', 'dirty'], [0, 2])
    expect(sign(g, 'e1')).toEqual({
      spotless: 'negative',
      dirty: 'positive',
      other: 'positive',
    })
  })

  it('drops the levels of a node without a leveled type', () => {
    const g = setLevels(graph(), 'T', ['a', 'b'], [null, null])
    const t = g.nodes.find((n) => n.id === 'T')!
    expect('levels' in t).toBe(false)
    expect('shares' in t).toBe(false)
  })

  it('handles level names that are object keys', () => {
    const g0 = graph()
    g0.edges[0] = edge('e1', 'D', 'W', { sign: { clean: 'positive' } })
    const g = setLevels(
      g0,
      'W',
      ['constructor', '__proto__', 'dirty'],
      [0, null, 2],
    )
    expect(Object.keys(sign(g, 'e1') as object)).toEqual(['constructor'])
    expect(Object.getPrototypeOf(sign(g, 'e1'))).toBe(Object.prototype)
  })

  it('does not change its input, and ignores an unknown node', () => {
    const before = graph()
    const snapshot = structuredClone(before)
    setLevels(before, 'W', ['x', 'y', 'z'], [2, 1, 0])
    expect(before).toEqual(snapshot)
    expect(setLevels(before, 'nope', ['x'], [null])).toBe(before)
  })

  it('throws when origin and levels differ in length', () => {
    expect(() => setLevels(graph(), 'W', ['a'], [])).toThrow()
  })
})

describe('hasSimulationDetails', () => {
  it('is true when shares, form, subtype, sign or strength is set', () => {
    expect(hasSimulationDetails(node('a'))).toBe(false)
    expect(hasSimulationDetails(node('a', 'quantitative'))).toBe(false)
    expect(
      hasSimulationDetails(
        node('a', 'quantitative', undefined, { subtype: 'discrete' }),
      ),
    ).toBe(true)
    expect(hasSimulationDetails(node('a', 'nominal', ['a', 'b']))).toBe(false)
    expect(
      hasSimulationDetails(
        node('a', 'nominal', ['a', 'b'], { shares: [0.5, 0.5] }),
      ),
    ).toBe(true)
    expect(
      hasSimulationDetails(node('a', undefined, undefined, { form: 'smooth' })),
    ).toBe(true)
    expect(hasSimulationDetails(edge('e', 'a', 'b'))).toBe(false)
    expect(hasSimulationDetails(edge('e', 'a', 'b', { note: 'x' }))).toBe(false)
    expect(
      hasSimulationDetails(edge('e', 'a', 'b', { sign: 'negative' })),
    ).toBe(true)
    expect(
      hasSimulationDetails(edge('e', 'a', 'b', { strength: 'large' })),
    ).toBe(true)
  })
})
