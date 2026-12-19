import { describe, expect, it } from 'vitest'
import { moveNode } from '@/model/graph'
import { toYaml } from '@/model/yaml'
import smokingYaml from '@/model/__fixtures__/smoking.dag.yaml?raw'
import type { LessonEvent } from '@/store/lessonEvents'
import { filesLesson as lesson } from './files'
import { stepDone } from './helpers'
import { findLesson, LESSONS } from './index'
import {
  event,
  expectScriptedRun,
  expectStepsAsInDoc,
  expectWritingRules,
  idOf,
  inOrder,
  practiceYaml,
  stepStart,
  withEvent,
  type Tasks,
} from './lessonTestKit'
import type { LessonContext } from './types'

const TASKS: Tasks = {
  2: inOrder(event('code-opened', 'yaml'), event('code-downloaded', 'yaml')),
  3: inOrder(event('code-opened', 'dagitty'), event('code-copied', 'dagitty')),
  4: event('export-downloaded', 'pdf'),
  5: event('link-copied'),
  6: event('undo'),
}

const startOf = (n: number) => stepStart(lesson, TASKS, n)
const done = (n: number, c: LessonContext) => stepDone(lesson.steps[n - 1], c)

describe('files lesson', () => {
  it('is registered with its metadata', () => {
    expect(LESSONS[3]).toBe(lesson)
    expect(findLesson('files')).toBe(lesson)
    expect(lesson.title).toBe('Saving, sharing and exporting')
    expect(lesson.summary).toBe(
      'Files for other tools, images, links and undo.',
    )
    expect(lesson.track).toBe('app')
  })

  it('loads the smoking fixture as its practice graph', () => {
    expect(practiceYaml('files')).toBeUndefined()
    const graph = lesson.sample()
    expect(toYaml(graph)).toBe(smokingYaml)
    expect(graph.name).toBe('Smoking and birth weight')
    expect(graph.nodes.map((n) => [n.name, n.role, n.type, n.subtype])).toEqual(
      [
        ['Maternal smoking', 'exposure', 'nominal', undefined],
        ['Birth weight', 'outcome', 'quantitative', 'continuous'],
        ['SES', 'other', 'ordinal', undefined],
        ['Genetic factors', 'latent', undefined, undefined],
      ],
    )
    const name = (id: string) => graph.nodes.find((n) => n.id === id)?.name
    expect(graph.edges.map((e) => [name(e.source), name(e.target)])).toEqual([
      ['SES', 'Maternal smoking'],
      ['Maternal smoking', 'Birth weight'],
      ['SES', 'Birth weight'],
      ['Genetic factors', 'Birth weight'],
    ])
  })

  it('has the step texts of LESSONS.md', () => {
    expect(lesson.steps).toHaveLength(7)
    expectStepsAsInDoc(lesson)
  })

  it('keeps bodies to three sentences, key ideas and tasks to one', () => {
    expectWritingRules(lesson)
  })

  it('has no pointers and no picks', () => {
    for (const step of lesson.steps) {
      expect(step.pick).toBeUndefined()
      expect(step.pointer).toBeUndefined()
    }
  })

  it('each checked step is not done at its start and done after its task', () => {
    expectScriptedRun(lesson, TASKS)
  })

  it('step 2 needs a GraphCreator download', () => {
    const start = startOf(2)
    const after = (e: LessonEvent) => done(2, withEvent(start, e))
    expect(after({ kind: 'code-opened', format: 'yaml' })).toBe(false)
    expect(after({ kind: 'code-copied', format: 'yaml' })).toBe(false)
    expect(after({ kind: 'code-downloaded', format: 'dagitty' })).toBe(false)
  })

  it('step 3 needs a DAGitty copy or download', () => {
    const start = startOf(3)
    const after = (e: LessonEvent) => done(3, withEvent(start, e))
    expect(after({ kind: 'code-downloaded', format: 'dagitty' })).toBe(true)
    expect(after({ kind: 'code-opened', format: 'dagitty' })).toBe(false)
    expect(after({ kind: 'code-copied', format: 'gml' })).toBe(false)
    expect(after({ kind: 'code-downloaded', format: 'yaml' })).toBe(false)
  })

  it('step 4 needs a PDF download', () => {
    const start = startOf(4)
    const after = (e: LessonEvent) => done(4, withEvent(start, e))
    expect(after({ kind: 'export-downloaded', format: 'png' })).toBe(false)
    expect(after({ kind: 'export-copied', format: 'svg' })).toBe(false)
  })

  it('step 6 needs an undo, not just a move', () => {
    const start = startOf(6)
    const moved = {
      ...start,
      graph: moveNode(start.graph, idOf(start.graph, 'SES'), { x: 0, y: 0 }),
    }
    expect(done(6, moved)).toBe(false)
    expect(done(6, withEvent(moved, { kind: 'undo' }))).toBe(true)
  })
})
