import { describe, expect, it } from 'vitest'
import {
  checkCodeFormat,
  loincCheckDigitOk,
  snomedCheckDigitOk,
  suggestUcum,
  typeFits,
  typeFromScale,
  typeFromSynonyms,
} from './codes'
import { NODE_TYPES } from './schema'

const WRONG_CHECK_DIGIT = 'has a wrong check digit'
const NOT_LOINC =
  'does not look like a LOINC code (digits, a dash and one digit, such as 4548-4)'
const NOT_SNOMED = 'does not look like a SNOMED CT code (6 to 18 digits)'
const NOT_ICD = 'does not look like an ICD-10 code (such as E11 or E11.9)'
const NOT_ATC = 'does not look like an ATC code (such as A10BA02)'

const check = (system: string, code: string) =>
  checkCodeFormat({ system, code })

describe('loincCheckDigitOk', () => {
  it.each(['4548-4', '17856-6', '72166-2', '2160-0', '718-7'])(
    'accepts %s',
    (code) => {
      expect(loincCheckDigitOk(code)).toBe(true)
    },
  )

  it.each(['4548-5', '4548-0', '4584-4', '4548', '4548-', 'abc-4', ''])(
    'rejects %s',
    (code) => {
      expect(loincCheckDigitOk(code)).toBe(false)
    },
  )
})

describe('snomedCheckDigitOk', () => {
  it.each(['44054006', '73211009', '38341003', '22298006', '195967001'])(
    'accepts %s',
    (code) => {
      expect(snomedCheckDigitOk(code)).toBe(true)
    },
  )

  it.each(['44054007', '44045006', '4405', '044054006', '4405400a', ''])(
    'rejects %s',
    (code) => {
      expect(snomedCheckDigitOk(code)).toBe(false)
    },
  )
})

describe('checkCodeFormat', () => {
  it.each([
    ['loinc', '4548-4'],
    ['loinc', '718-7'],
    ['snomed', '44054006'],
    ['icd-10-gm', 'E11'],
    ['icd-10-gm', 'E11.9'],
    ['icd-10-gm', 'E11.90'],
    ['icd-10-gm', 'G63.2*'],
    ['icd-10-gm', 'E11.4+'],
    ['icd-10-gm', 'U80!'],
    ['icd-10', 'E11'],
    ['icd-10', 'E11.9'],
    ['atc', 'A'],
    ['atc', 'A10'],
    ['atc', 'A10B'],
    ['atc', 'A10BA'],
    ['atc', 'A10BA02'],
    ['atc-de', 'A10BA02'],
  ])('accepts the %s code %s', (system, code) => {
    expect(check(system, code)).toBeNull()
  })

  it.each([
    ['loinc', '4548-5', WRONG_CHECK_DIGIT],
    ['loinc', '4548', NOT_LOINC],
    ['loinc', '12345678-1', NOT_LOINC],
    ['loinc', 'E11', NOT_LOINC],
    ['loinc', '', NOT_LOINC],
    ['snomed', '44054007', WRONG_CHECK_DIGIT],
    ['snomed', '12345', NOT_SNOMED],
    ['snomed', '1234567890123456789', NOT_SNOMED],
    ['snomed', '044054006', NOT_SNOMED],
    ['snomed', '4548-4', NOT_SNOMED],
    ['icd-10-gm', 'E1', NOT_ICD],
    ['icd-10-gm', 'e11', NOT_ICD],
    ['icd-10-gm', 'E11.', NOT_ICD],
    ['icd-10-gm', 'E11.123', NOT_ICD],
    ['icd-10', 'E1', NOT_ICD],
    ['icd-10', '4548-4', NOT_ICD],
    ['atc', 'A1', NOT_ATC],
    ['atc-de', 'A1', NOT_ATC],
    ['atc', 'A10BA0', NOT_ATC],
    ['atc', 'A10BA021', NOT_ATC],
    ['atc', 'a10ba02', NOT_ATC],
  ])('says why the %s code %s is wrong', (system, code, reason) => {
    expect(check(system, code)).toBe(reason)
  })

  it('never checks a code whose system is a URI', () => {
    expect(check('http://loinc.org', 'not a code')).toBeNull()
    expect(check('https://example.org/codes', '')).toBeNull()
  })

  it('leaves an unknown system to the validation error', () => {
    expect(check('lonic', '4548-5')).toBeNull()
  })
})

describe('suggestUcum', () => {
  it.each([
    ['year', 'a'],
    ['yr', 'a'],
    ['month', 'mo'],
    ['week', 'wk'],
    ['day', 'd'],
    ['hour', 'h'],
    ['hr', 'h'],
    ['minute', 'min'],
    ['second', 's'],
    ['sec', 's'],
    ['gram', 'g'],
    ['kilogram', 'kg'],
    ['percent', '%'],
    ['kg/m²', 'kg/m2'],
    ['kg/m^2', 'kg/m2'],
    ['mmHg', 'mm[Hg]'],
    ['bpm', '/min'],
    ['beats/min', '/min'],
    ['µg', 'ug'],
    ['mcg', 'ug'],
    ['µmol/L', 'umol/L'],
    ['°C', 'Cel'],
    ['celsius', 'Cel'],
    ['litre', 'L'],
    ['liter', 'L'],
    ['cm', 'cm'],
    ['mm', 'mm'],
    ['m', 'm'],
  ])('maps %s to %s', (wording, ucum) => {
    expect(suggestUcum(wording)).toBe(ucum)
  })

  it.each([
    ['Years', 'a'],
    ['YEAR', 'a'],
    ['  years  ', 'a'],
    ['yrs', 'a'],
    ['Months', 'mo'],
    ['weeks', 'wk'],
    ['Days', 'd'],
    ['hours', 'h'],
    ['Hrs', 'h'],
    ['minutes', 'min'],
    ['Seconds', 's'],
    ['secs', 's'],
    ['Grams', 'g'],
    ['kilograms', 'kg'],
    ['Percent', '%'],
    ['KG/M²', 'kg/m2'],
    ['MMHG', 'mm[Hg]'],
    ['BPM', '/min'],
    ['MCG', 'ug'],
    ['µmol/l', 'umol/L'],
    ['°c', 'Cel'],
    ['Celsius', 'Cel'],
    ['Litres', 'L'],
    ['liters', 'L'],
    ['CM', 'cm'],
  ])('ignores case and a plural s in %s', (wording, ucum) => {
    expect(suggestUcum(wording)).toBe(ucum)
  })

  it.each(['', ' ', 's', 'a', 'mg/dL', 'furlong', 'toString', 'constructor'])(
    'has no suggestion for "%s"',
    (wording) => {
      expect(suggestUcum(wording)).toBeNull()
    },
  )
})

describe('typeFromSynonyms', () => {
  it.each([
    ['Quantitative', 'quantitative'],
    ['Ordinal', 'ordinal'],
    ['Nominal', 'nominal'],
    ['Narrative', 'other'],
    ['Document', 'other'],
  ] as const)('reads the word %s as %s', (word, type) => {
    expect(typeFromSynonyms(word)).toBe(type)
    expect(
      typeFromSynonyms(
        `BP sys; Blood pressure systolic;${word} ;Point in time`,
      ),
    ).toBe(type)
    expect(typeFromSynonyms(`  ${word}  `)).toBe(type)
  })

  it('takes the first scale word when there are several', () => {
    expect(typeFromSynonyms('Ordinal;Quantitative')).toBe('ordinal')
  })

  it('needs the exact word as one whole part', () => {
    expect(typeFromSynonyms('quantitative; ORDINAL')).toBe(null)
    expect(typeFromSynonyms('Quantitative test; Semi-Quantitative')).toBe(null)
    expect(typeFromSynonyms('Narrative report, Nominal')).toBe(null)
    expect(typeFromSynonyms('Glucose; Bld; Point in time')).toBe(null)
    expect(typeFromSynonyms('')).toBe(null)
    expect(typeFromSynonyms(null)).toBe(null)
  })
})

describe('typeFromScale', () => {
  it.each([
    ['Qn', 'quantitative'],
    ['SemiQn', 'quantitative'],
    ['Ord', 'ordinal'],
    ['OrdQn', 'ordinal'],
    ['Nom', 'nominal'],
    ['Nar', 'other'],
    ['Doc', 'other'],
    ['Multi', 'other'],
    ['Set', 'other'],
  ] as const)('reads the scale %s as %s', (scale, type) => {
    expect(typeFromScale(scale)).toBe(type)
  })

  it('leaves no scale, an unknown one and a different case unknown', () => {
    expect(typeFromScale('-')).toBe(null)
    expect(typeFromScale(null)).toBe(null)
    expect(typeFromScale('')).toBe(null)
    expect(typeFromScale('qn')).toBe(null)
    expect(typeFromScale('toString')).toBe(null)
  })
})

describe('typeFits', () => {
  it('fits only the same type when both are known', () => {
    for (const code of NODE_TYPES) {
      for (const node of NODE_TYPES) {
        expect(typeFits(code, node), `${code} on ${node}`).toBe(code === node)
      }
    }
  })

  it('fits an unknown code type, other, and an untyped node', () => {
    for (const node of [...NODE_TYPES, undefined]) {
      expect(typeFits(null, node)).toBe(true)
      expect(typeFits('other', node)).toBe(true)
    }
    for (const code of NODE_TYPES) expect(typeFits(code, undefined)).toBe(true)
  })
})
