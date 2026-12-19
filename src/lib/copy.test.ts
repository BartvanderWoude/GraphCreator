import { describe, expect, it } from 'vitest'
import { DISPLAY_KEYS } from '@/lib/display'
import { ANALYSIS_KEYS } from '@/store/uiStore'
import { FORMS, NODE_TYPES, SIGNS, STRENGTHS, SUBTYPES } from '@/model/schema'
import {
  ANALYSIS_TEXT,
  ANALYSIS_TITLES,
  CODES,
  DISPLAY_LABELS,
  DISPLAY_TIPS,
  DISPLAY_TITLE,
  EXPORT_DESCRIPTION,
  FIELD_TIPS,
  FORM_DESCRIPTIONS,
  FORM_LABELS,
  joinNames,
  SIGN_LABELS,
  STRENGTH_DESCRIPTIONS,
  STRENGTH_LABELS,
  GRAPH_LOCK,
  LEGEND_LABELS,
  MARK_LABELS,
  SUBTYPE_LABELS,
  TYPE_LABELS,
} from './copy'

describe('joinNames', () => {
  it('joins zero, one, two and three names', () => {
    expect(joinNames([])).toBe('')
    expect(joinNames(['A'])).toBe('A')
    expect(joinNames(['A', 'B'])).toBe('A and B')
    expect(joinNames(['A', 'B', 'C'])).toBe('A, B and C')
    expect(joinNames(['Age', 'Maternal smoking', 'SES', 'Sex'])).toBe(
      'Age, Maternal smoking, SES and Sex',
    )
  })
})

describe('ANALYSIS_TITLES', () => {
  it('has a title for every section, in section order', () => {
    expect(ANALYSIS_KEYS.map((k) => ANALYSIS_TITLES[k])).toEqual([
      'Report',
      'Adjustment sets',
      'Paths',
      'Instruments',
      'Independencies',
    ])
  })
})

describe('ANALYSIS_TEXT templates', () => {
  const t = ANALYSIS_TEXT

  it('fill in the report sentences', () => {
    expect(t.totalEffect(['Maternal smoking'], ['Birth weight'])).toBe(
      'Total effect of Maternal smoking on Birth weight.',
    )
    expect(t.totalEffect(['E1', 'E2'], ['D1', 'D2', 'D3'])).toBe(
      'Total effect of E1 and E2 on D1, D2 and D3.',
    )
    expect(t.zSufficient(['SES', 'Age'])).toBe(
      'Your adjusted set (SES, Age) is sufficient, as implied by this DAG.',
    )
    expect(t.zNotSufficient([])).toBe(
      'Your adjusted set (empty) is not sufficient, as implied by this DAG.',
    )
    expect(t.zNotSufficient(['Z'])).toBe(
      'Your adjusted set (Z) is not sufficient, as implied by this DAG.',
    )
    expect(t.zForbidden(['M', 'K'])).toBe(
      'M and K lie on or after a causal path from the exposure; adjusting for them can block or bias the effect.',
    )
    expect(t.selectionBias(['Hospital admission'])).toBe(
      'Selecting on Hospital admission biases the effect, and no adjustment set can remove that bias.',
    )
    expect(t.selectionBias(['S1', 'S2'])).toBe(
      'Selecting on S1 and S2 biases the effect, and no adjustment set can remove that bias.',
    )
    expect(t.selected(['Hospital admission'])).toBe(
      'Always conditioned on (selected): Hospital admission.',
    )
    expect(t.latent([])).toBe('Latent: none.')
    expect(t.latent(['U1', 'U2'])).toBe('Latent: U1 and U2.')
  })

  it('fill in the list rows and counts', () => {
    expect(t.set([])).toBe('(empty set)')
    expect(t.set(['A', 'Z'])).toBe('A, Z')
    expect(t.count(3)).toBe('(3)')
    expect(t.showAll(42)).toBe('Show all 42')
    expect(t.switchLabel('Adjustment sets')).toBe('Show adjustment sets')
    expect(t.pathTag('causal', true)).toBe('causal · open')
    expect(t.pathTag('biasing', false)).toBe('biasing · closed')
    expect(t.instrument('Z', [])).toBe('Z')
    expect(t.instrument('A', ['B', 'M'])).toBe('A | B, M')
    expect(t.independence('A', 'B', [])).toBe('A ⫫ B')
    expect(t.independence('A', 'B', ['C', 'D'])).toBe('A ⫫ B | C, D')
    expect(t.independence('A', 'B', [])).toContain('⫫')
  })

  it('has the fixed sentences of spec 5.8', () => {
    expect(t.noExposureOrOutcome).toBe(
      'Mark at least one exposure and one outcome to see the analysis.',
    )
    expect(t.setsTruncated).toBe('Showing the first 100 sets.')
    expect(t.pathsTruncated).toBe(
      'There are more than 500 paths, too many to list or highlight.',
    )
  })
})

describe('simulation texts (phase 49)', () => {
  const TERMS: Record<keyof typeof FIELD_TIPS, string> = {
    role: 'Role',
    type: 'Type',
    subtype: 'Subtype',
    levels: 'Levels',
    unit: 'Unit',
    codes: 'Codes',
    evidence: 'Evidence',
    note: 'Note',
    simulation: 'Simulation',
    shares: 'Shares',
    form: 'Functional form',
    sign: 'Sign',
    strength: 'Strength',
  }

  it.each(Object.entries(TERMS))(
    'the %s tip starts with its term and has at most 30 words',
    (key, term) => {
      const tip = FIELD_TIPS[key as keyof typeof FIELD_TIPS]
      expect(tip.startsWith(`${term}: `)).toBe(true)
      expect(tip.split(/\s+/).length).toBeLessThanOrEqual(30)
      expect(tip.endsWith('.')).toBe(true)
    },
  )

  it('has the 5.9 tips', () => {
    expect(FIELD_TIPS.simulation).toBe(
      'Simulation: optional details for generating synthetic data from this DAG. Other tools read them from the GraphCreator file.',
    )
    expect(FIELD_TIPS.form).toBe(
      "Functional form: how this variable's causes combine. Linear effects add up, smooth effects curve, threshold effects switch at cut-offs.",
    )
  })

  it('labels and describes every sign, strength and form', () => {
    expect(SIGNS.map((s) => SIGN_LABELS[s])).toEqual(['Positive', 'Negative'])
    expect(STRENGTHS.map((s) => STRENGTH_LABELS[s])).toEqual([
      'Small',
      'Medium',
      'Large',
    ])
    expect(FORMS.map((f) => FORM_LABELS[f])).toEqual([
      'Linear',
      'Smooth',
      'Threshold',
    ])
    for (const text of [
      ...Object.values(STRENGTH_DESCRIPTIONS),
      ...Object.values(FORM_DESCRIPTIONS),
    ]) {
      expect(text.endsWith('.')).toBe(true)
    }
    expect(STRENGTH_DESCRIPTIONS.small).toBe(
      'A weak effect, about 0.1 to 0.3 on a standardized scale.',
    )
    expect(FORM_DESCRIPTIONS.threshold).toBe(
      'Effects switch at cut-offs, such as a risk that jumps above an age.',
    )
  })
})

describe('GRAPH_LOCK (spec 4.17)', () => {
  it('follows the tooltip and voice rules', () => {
    expect(GRAPH_LOCK.tip.startsWith('Lock graph:')).toBe(true)
    expect(GRAPH_LOCK.tip.split(/\s+/).length).toBeLessThanOrEqual(30)
    for (const text of [GRAPH_LOCK.tip, GRAPH_LOCK.note, GRAPH_LOCK.reason]) {
      expect(text.endsWith('.')).toBe(true)
      expect(text).not.toMatch(/n't|'re|'s /)
    }
    expect(GRAPH_LOCK.label).toBe('Lock graph')
  })
})

describe('display texts (spec 4.18)', () => {
  it('labels every display option in switch order', () => {
    expect(DISPLAY_TITLE).toBe('Display')
    expect(DISPLAY_KEYS.map((k) => DISPLAY_LABELS[k])).toEqual([
      'Signs',
      'Sign colors',
      'Strength',
      'Forms',
      'Variable types',
      'Dashed latent',
    ])
  })

  it.each([
    ['title', DISPLAY_TITLE],
    ...DISPLAY_KEYS.map((k) => [k, DISPLAY_LABELS[k]] as const),
  ] as const)(
    'the %s tip starts with its term and follows the tooltip rules',
    (key, term) => {
      const tip = DISPLAY_TIPS[key]
      expect(tip.startsWith(`${term}: `)).toBe(true)
      expect(tip.split(/\s+/).length).toBeLessThanOrEqual(30)
      expect(tip.endsWith('.')).toBe(true)
      expect(tip).not.toMatch(/n't|'re|'s /)
    },
  )

  it('has the 4.18 texts', () => {
    expect(DISPLAY_TIPS.signs).toBe(
      'Signs: a +, \u2212 or \u00b1 badge in the middle of each edge with a sign.',
    )
    expect(EXPORT_DESCRIPTION).toBe(
      'The image shows the graph as on the canvas, with the Display options of the Edit panel, and an optional legend.',
    )
    expect(Object.values(LEGEND_LABELS)).toEqual([
      'Positive effect',
      'Negative effect',
      'Mixed effects',
      'No sign',
      'Small effect',
      'Medium effect',
      'Large effect',
      'No strength',
    ])
    for (const s of STRENGTHS) expect(LEGEND_LABELS[s]).toMatch(/ effect$/)
  })

  it('names the canvas marks', () => {
    expect(FORMS.map((f) => MARK_LABELS.form(f))).toEqual([
      'Functional form: Linear',
      'Functional form: Smooth',
      'Functional form: Threshold',
    ])
    expect(NODE_TYPES.map((t) => MARK_LABELS.type(t))).toEqual([
      'Variable type: Quantitative',
      'Variable type: Ordinal',
      'Variable type: Nominal',
    ])
  })

  it('labels the types and subtypes', () => {
    expect(NODE_TYPES.map((t) => TYPE_LABELS[t])).toEqual([
      'Quantitative',
      'Ordinal',
      'Nominal',
    ])
    expect(SUBTYPES.map((t) => SUBTYPE_LABELS[t])).toEqual([
      'Continuous',
      'Discrete',
    ])
  })
})

describe('CODES notes', () => {
  it.each(['sentNote', 'dialogSentNote'] as const)(
    'the %s says that LOINC codes may go to HL7',
    (key) => {
      expect(CODES[key]).toContain('US National Library of Medicine')
      expect(CODES[key]).toContain('Do not enter patient data.')
      expect(
        CODES[key].endsWith(
          "LOINC codes may also be sent to HL7's terminology server.",
        ),
      ).toBe(true)
    },
  )
})
