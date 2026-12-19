import { describe, expect, it } from 'vitest'
import commonFile from '@/data/commonLoinc.json'
import {
  closeness,
  isNoise,
  matchCommon,
  orderForUnit,
  rankCandidates,
  searchWords,
  unitFamily,
  type CodeCandidate,
  type CommonCode,
} from '@/model/commonCodes'
import type { CodeType } from '@/model/codes'

const COMMON = commonFile as CommonCode[]

const answers: Record<string, { default: CodeCandidate[] }> = import.meta.glob(
  './__fixtures__/loincSearch/*.json',
  { eager: true },
)

function recorded(name: string): CodeCandidate[] {
  const file = name.toLowerCase().replaceAll(' ', '-')
  return answers[`./__fixtures__/loincSearch/${file}.json`].default
}

function item(
  code: string,
  display: string,
  type: CodeType = 'quantitative',
  units: string[] = [],
): CodeCandidate {
  return { code, display, type, units }
}

const codes = (items: CodeCandidate[]) => items.map((entry) => entry.code)

const MOLAR: CommonCode = {
  code: '14682-9',
  display: 'Creatinine [Moles/volume] in Serum or Plasma',
  type: 'quantitative',
  unit: 'umol/L',
  si: 1,
}
const MASS: CommonCode = {
  code: '2160-0',
  display: 'Creatinine [Mass/volume] in Serum or Plasma',
  type: 'quantitative',
  unit: 'mg/dL',
  us: 1,
}
const SODIUM: CommonCode = {
  code: '2951-2',
  display: 'Sodium [Moles/volume] in Serum or Plasma',
  type: 'quantitative',
  unit: 'mmol/L',
  si: 5,
  us: 5,
}
const SMALL = [MOLAR, MASS, SODIUM]

describe('words and closeness', () => {
  it('splits a text into lower-case words', () => {
    expect(searchWords('  Hemoglobin A1c/Hemoglobin.total [Mass] ')).toEqual([
      'hemoglobin',
      'a1c',
      'hemoglobin',
      'total',
      'mass',
    ])
    expect(searchWords(' - ')).toEqual([])
  })

  it('gives the share of name words that start with a search word', () => {
    expect(closeness('Systolic blood pressure', ['systolic', 'blood'])).toBe(
      2 / 3,
    )
    expect(closeness('Body weight', ['bod', 'weight'])).toBe(1)
    expect(closeness('Body weight', [])).toBe(0)
    expect(closeness('', ['a'])).toBe(0)
  })
})

describe('isNoise', () => {
  it.each([
    'Deprecated Hemoglobin A1c in Blood',
    'Creatinine panel - Urine',
    'HEDIS 2020 Value Set - BMI',
    'HbA1c measurement device Vendor name',
    'Systolic blood pressure goal',
    'Body mass index formula Narrative',
    'Have you ever smoked [PhenX]',
    'Evaluation and Management of Smoking Cessation Note',
  ])('calls "%s" noise', (display) => {
    expect(isNoise(item('1-1', display))).toBe(true)
  })

  it('calls a code of type other noise', () => {
    expect(isNoise(item('1-1', 'Heart rate', 'other'))).toBe(true)
    expect(isNoise(item('1-1', 'Heart rate', null))).toBe(false)
    expect(isNoise(item('1-1', 'Heart rate', 'quantitative'))).toBe(false)
    expect(isNoise(item('1-1', 'Pain severity', 'ordinal'))).toBe(false)
    expect(isNoise(item('1-1', 'Smoking status', 'nominal'))).toBe(false)
  })

  it.each([
    'HEDIS 2019-2020 Codes to identify HbA1c tests',
    'Hedis HbA1c test',
    'CODES TO IDENTIFY diabetes',
  ])('calls the HEDIS value-set code "%s" noise', (display) => {
    expect(isNoise(item('1-1', display, 'quantitative'))).toBe(true)
  })

  it('keeps a name that only contains "note" inside a word', () => {
    expect(isNoise(item('1-1', 'Noted weight'))).toBe(false)
  })
})

describe('matchCommon', () => {
  it('finds the entries whose name has every search word', () => {
    expect(codes(matchCommon('creat serum', SMALL))).toEqual([
      '14682-9',
      '2160-0',
    ])
    expect(matchCommon('creatinine urine', SMALL)).toEqual([])
    expect(matchCommon('  ', SMALL)).toEqual([])
  })

  it('gives the unit as the only unit', () => {
    expect(matchCommon('sodium', SMALL)).toEqual([
      {
        code: '2951-2',
        display: 'Sodium [Moles/volume] in Serum or Plasma',
        type: 'quantitative',
        units: ['mmol/L'],
      },
    ])
  })
})

describe('rankCandidates', () => {
  it('puts common codes first, by rank', () => {
    const found = [
      item('9-9', 'Sodium in Sweat'),
      item('2951-2', SODIUM.display),
      item('2160-0', MASS.display),
    ]
    expect(codes(rankCandidates('x', found, SMALL))).toEqual([
      '2160-0',
      '2951-2',
      '9-9',
    ])
  })

  it('orders the others by closeness, then by the shorter name', () => {
    const found = [
      item('1-1', 'Aorta Systolic blood pressure'),
      item('2-2', 'Systolic blood pressure mean'),
      item('3-3', 'Systolic blood pressure'),
    ]
    expect(codes(rankCandidates('systolic blood pressure', found, []))).toEqual(
      ['3-3', '2-2', '1-1'],
    )
  })

  it('keeps a unit pair together with the molar code first', () => {
    const found = [item('2160-0', MASS.display), item('2951-2', SODIUM.display)]
    expect(codes(rankCandidates('creatinine', found, SMALL))).toEqual([
      '14682-9',
      '2160-0',
      '2951-2',
    ])
  })

  it('gives the common matches in rank order when nothing was found', () => {
    expect(codes(rankCandidates('serum', [], SMALL))).toEqual([
      '14682-9',
      '2160-0',
      '2951-2',
    ])
  })

  it('fills a missing unit from the common list', () => {
    const [first] = rankCandidates(
      'sodium',
      [item('2951-2', SODIUM.display)],
      SMALL,
    )
    expect(first.units).toEqual(['mmol/L'])
  })

  it('takes the type from the common list when it has one', () => {
    const common: CommonCode[] = [
      { ...SODIUM, type: 'ordinal' },
      { ...MOLAR, type: null },
    ]
    const found = [
      item('2951-2', SODIUM.display, null),
      item('14682-9', MOLAR.display, 'quantitative'),
      item('9-9', 'Sodium in Sweat', null),
    ]
    expect(
      rankCandidates('x', found, common).map((entry) => [
        entry.code,
        entry.type,
      ]),
    ).toEqual([
      ['14682-9', 'quantitative'],
      ['2951-2', 'ordinal'],
      ['9-9', null],
    ])
  })

  it('drops a code the common list calls other', () => {
    const common: CommonCode[] = [{ ...SODIUM, type: 'other' }]
    const found = [item('2951-2', SODIUM.display, null)]
    expect(rankCandidates('sodium', found, common)).toEqual([])
  })

  it('drops noise, or sorts it last when asked to keep it', () => {
    const found = [
      item('1-1', 'Deprecated Heart rate'),
      item('2-2', 'Heart rate'),
    ]
    expect(codes(rankCandidates('heart rate', found, []))).toEqual(['2-2'])
    expect(
      codes(rankCandidates('heart rate', found, [], { keepNoise: true })),
    ).toEqual(['2-2', '1-1'])
  })

  it('gives a plain name a seat among the first four', () => {
    const common: CommonCode[] = [1, 2, 3, 4, 5].map((rank) => ({
      code: `${rank}-0`,
      display: `Ethanol in Fluid number ${rank} of many`,
      type: 'quantitative',
      unit: 'mg/dL',
      us: rank,
    }))
    const found = [
      ...common.map((entry) => item(entry.code, entry.display)),
      item('9-9', 'Alcohol use', 'nominal'),
    ]
    expect(codes(rankCandidates('alcohol', found, common)).slice(0, 4)).toEqual(
      ['1-0', '2-0', '9-9', '3-0'],
    )
  })
})

describe('unit versions', () => {
  it('reads the family from the name', () => {
    expect(unitFamily(MOLAR.display)).toBe('molar')
    expect(unitFamily(MASS.display)).toBe('mass')
    expect(unitFamily('Heart rate')).toBe(null)
  })

  it('swaps only the pair whose second unit is the node unit', () => {
    const items = rankCandidates(
      'serum',
      [],
      [
        ...SMALL,
        {
          code: '2947-0',
          display: 'Sodium [Mass/volume] in Serum or Plasma',
          type: 'quantitative',
          unit: 'mg/dL',
          us: 9,
        },
      ],
    )
    expect(codes(items)).toEqual(['14682-9', '2160-0', '2951-2', '2947-0'])
    expect(codes(orderForUnit(items, undefined))).toEqual(codes(items))
    expect(codes(orderForUnit(items, 'umol/L'))).toEqual(codes(items))
    expect(codes(orderForUnit(items, 'mg/dL'))).toEqual([
      '2160-0',
      '14682-9',
      '2947-0',
      '2951-2',
    ])
  })
})

describe('the acceptance table of CODES_SPEC.md 4.9', () => {
  const first = (name: string, count: number) =>
    codes(rankCandidates(name, recorded(name), COMMON)).slice(0, count)

  it.each([
    ['HbA1c', ['4548-4']],
    ['creatinine', ['14682-9', '2160-0']],
    ['glucose', ['14749-6', '2345-7']],
    ['cholesterol', ['14647-2', '2093-3']],
    ['sodium', ['2951-2']],
    ['potassium', ['2823-3']],
    ['hemoglobin', ['59260-0', '718-7']],
    ['systolic blood pressure', ['8480-6']],
    ['heart rate', ['8867-4']],
    ['body weight', ['29463-7']],
    ['body height', ['8302-2']],
    ['body temperature', ['8310-5']],
  ])('%s starts with %j', (name, expected) => {
    expect(first(name, expected.length)).toEqual(expected)
  })

  it('ranks recorded answers that carry no type', () => {
    expect(recorded('HbA1c').every((entry) => entry.type === null)).toBe(true)
  })

  it.each([
    ['CRP', '1988-5'],
    ['BMI', '39156-5'],
    ['smoking', '72166-2'],
    ['alcohol', '111840-5'],
  ])('%s has %s in the first four', (name, code) => {
    expect(first(name, 4)).toContain(code)
  })

  it('still finds the creatinine pair without an answer from NLM', () => {
    expect(codes(rankCandidates('creatinine', [], COMMON)).slice(0, 2)).toEqual(
      ['14682-9', '2160-0'],
    )
  })
})

describe('the data file', () => {
  const types: CodeType[] = [
    'quantitative',
    'ordinal',
    'nominal',
    'other',
    null,
  ]
  const typeOf = (code: string) =>
    COMMON.find((entry) => entry.code === code)?.type

  it('gives every entry a type and no data type', () => {
    for (const entry of commonFile as Record<string, unknown>[]) {
      expect(Object.hasOwn(entry, 'type')).toBe(true)
      expect(Object.hasOwn(entry, 'datatype')).toBe(false)
      expect(types).toContain(entry.type)
    }
  })

  it('has the types of the LOINC scale', () => {
    expect(typeOf('4548-4')).toBe('quantitative')
    expect(typeOf('20454-5')).toBe('ordinal')
    expect(typeOf('2756-5')).toBe('quantitative')
  })

  it('has well-formed, unique entries', () => {
    expect(COMMON.length).toBeGreaterThan(2000)
    expect(COMMON.length).toBeLessThan(2600)
    expect(new Set(COMMON.map((entry) => entry.code)).size).toBe(COMMON.length)
    for (const entry of COMMON) {
      expect(entry.code).toMatch(/^\d{1,7}-\d$/)
      expect(entry.display.trim()).not.toBe('')
      expect(entry.si !== undefined || entry.us !== undefined).toBe(true)
      for (const rank of [entry.si, entry.us]) {
        if (rank !== undefined) {
          expect(Number.isInteger(rank) && rank > 0).toBe(true)
        }
      }
    }
  })
})
