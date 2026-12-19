import { describe, expect, it, vi } from 'vitest'
import {
  isValidUcum,
  LOINC_SEARCH_MAX,
  LOINC_SEARCH_URL,
  LOOKUP_TIMEOUT_MS,
  lookupLoinc,
  lookupLoincTypes,
  lookupScale,
  searchLoinc,
  searchUcum,
  TX_LOOKUP_URL,
  UCUM_SEARCH_URL,
  UCUM_VALID_URL,
} from './terminology'

const HBA1C =
  '[1,["4548-4"],{"RELATEDNAMES2":["A1c; Chemistry; Glycated hemoglobin; HbA1c; Point in time; QNT; Quan; Quant; Quantitative; Random"],"units":[[{"unit":"%"}]]},[["4548-4","Hemoglobin A1c/Hemoglobin.total in Blood"]]]'
const HBA1C_SEARCH =
  '[1,["4548-4"],{"units":[[{"unit":"%"}]]},[["4548-4","Hemoglobin A1c/Hemoglobin.total in Blood"]]]'
const SMOKING =
  '[1,["72166-2"],{"RELATEDNAMES2":["Finding; Findings; H+P; H+P.HX; Nominal; P prime; Point in time; Random; Tobac smoke stat"],"units":[null]},[["72166-2","Tobacco smoking status"]]]'
const NOTHING = '[0,[],null,[]]'
const TYPES = JSON.stringify([
  3,
  ['2756-5', '8480-6', '72166-2'],
  {
    RELATEDNAMES2: [
      'Chemistry; Kidney; Log molar concentration; Point in time; Random; Renal; SmQn; UA; UR; Urn',
      'Art sys; Blood pressure; BP; BP sys; Cardio; Point in time; Pressure; QNT; Quan; Quant; Quantitative; Random; SBP; Sys BP',
      'Finding; Findings; H+P; H+P.HX; Nominal; P prime; Point in time; Random; Tobac smoke stat',
    ],
  },
  [['2756-5'], ['8480-6'], ['72166-2']],
])
const NO_TYPES = '[0,[],{},[]]'
const NOT_FOUND = JSON.stringify({
  resourceType: 'OperationOutcome',
  issue: [{ severity: 'error', code: 'not-found' }],
})

function scaleAnswer(scale: string | null) {
  const scaleParts: object[] = [{ name: 'code', valueCode: 'SCALE_TYP' }]
  if (scale !== null) {
    scaleParts.push(
      { name: 'value', valueCode: 'LP436123-6' },
      { name: 'description', valueString: scale },
    )
  }
  return JSON.stringify({
    resourceType: 'Parameters',
    parameter: [
      { name: 'name', valueString: 'LOINC' },
      { name: 'display', valueString: 'pH of Urine' },
      {
        name: 'property',
        part: [
          { name: 'code', valueCode: 'COMPONENT' },
          { name: 'description', valueString: 'Qn' },
        ],
      },
      { name: 'property', part: scaleParts },
    ],
  })
}

const NO_SCALE = JSON.stringify({
  resourceType: 'Parameters',
  parameter: [{ name: 'display', valueString: 'Some panel' }],
})
const KG_M2 =
  '[2,["kg/m2","kg/(s.m2)"],null,[["kg/m2","kilogram per square meter"],["kg/(s.m2)","kilogram per second per square meter"]]]'

function answering(body: string, status = 200) {
  return vi.fn<typeof fetch>(() =>
    Promise.resolve(new Response(body, { status })),
  )
}

function failing() {
  return vi.fn<typeof fetch>(() =>
    Promise.reject(new TypeError('Failed to fetch')),
  )
}

function hanging() {
  return vi.fn<typeof fetch>(
    (_input, init) =>
      new Promise((_resolve, reject) => {
        const signal = init?.signal
        if (!signal) return
        if (signal.aborted) reject(signal.reason)
        signal.addEventListener('abort', () => reject(signal.reason))
      }),
  )
}

function urlOf(fetchFn: ReturnType<typeof answering>): string {
  expect(fetchFn).toHaveBeenCalledTimes(1)
  return String(fetchFn.mock.calls[0]![0])
}

describe('request URLs', () => {
  it('searchLoinc asks for the terms with the default of 7 results', async () => {
    const fetchFn = answering(NOTHING)
    await searchLoinc('HbA1c', { fetchFn })
    expect(urlOf(fetchFn)).toBe(
      `${LOINC_SEARCH_URL}?terms=HbA1c&type=question&maxList=7&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=units`,
    )
  })

  it('searchLoinc caps max at LOINC_SEARCH_MAX', async () => {
    const fetchFn = answering(NOTHING)
    await searchLoinc('glucose', { fetchFn, max: 9000 })
    expect(LOINC_SEARCH_MAX).toBe(500)
    expect(urlOf(fetchFn)).toBe(
      `${LOINC_SEARCH_URL}?terms=glucose&type=question&maxList=500&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=units`,
    )
  })

  it('searchLoinc encodes the terms and sends max', async () => {
    const fetchFn = answering(NOTHING)
    await searchLoinc('blood pressure & pulse', { fetchFn, max: 3 })
    expect(urlOf(fetchFn)).toBe(
      `${LOINC_SEARCH_URL}?terms=blood+pressure+%26+pulse&type=question&maxList=3&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=units`,
    )
  })

  it('lookupLoinc searches the code field with 5 results', async () => {
    const fetchFn = answering(HBA1C)
    await lookupLoinc('4548-4', { fetchFn })
    const url = urlOf(fetchFn)
    expect(url).toBe(
      `${LOINC_SEARCH_URL}?terms=4548-4&sf=LOINC_NUM&maxList=5&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=RELATEDNAMES2%2Cunits`,
    )
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      terms: '4548-4',
      sf: 'LOINC_NUM',
      maxList: '5',
      df: 'LOINC_NUM,LONG_COMMON_NAME',
      ef: 'RELATEDNAMES2,units',
    })
  })

  it('lookupLoincTypes asks for the synonyms of every code at once', async () => {
    const fetchFn = answering(TYPES)
    await lookupLoincTypes(['2756-5', '8480-6', '72166-2'], { fetchFn })
    const url = urlOf(fetchFn)
    expect(url).toBe(
      `${LOINC_SEARCH_URL}?terms=&q=LOINC_NUM%3A%282756-5+OR+8480-6+OR+72166-2%29&maxList=3&df=LOINC_NUM&ef=RELATEDNAMES2`,
    )
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      terms: '',
      q: 'LOINC_NUM:(2756-5 OR 8480-6 OR 72166-2)',
      maxList: '3',
      df: 'LOINC_NUM',
      ef: 'RELATEDNAMES2',
    })
  })

  it('lookupLoincTypes sends nothing for an empty list', async () => {
    const fetchFn = answering(TYPES)
    expect(await lookupLoincTypes([], { fetchFn })).toEqual({
      ok: true,
      value: {},
    })
    expect(fetchFn).not.toHaveBeenCalled()
  })

  it('lookupScale asks tx.fhir.org for the scale with the FHIR header', async () => {
    const fetchFn = answering(scaleAnswer('SemiQn'))
    await lookupScale('2756-5', { fetchFn })
    const url = urlOf(fetchFn)
    expect(TX_LOOKUP_URL).toBe('https://tx.fhir.org/r4/CodeSystem/$lookup')
    expect(url).toBe(
      'https://tx.fhir.org/r4/CodeSystem/$lookup?system=http%3A%2F%2Floinc.org&code=2756-5&property=SCALE_TYP',
    )
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      system: 'http://loinc.org',
      code: '2756-5',
      property: 'SCALE_TYP',
    })
    const init = fetchFn.mock.calls[0]![1]
    expect(new Headers(init?.headers).get('Accept')).toBe(
      'application/fhir+json',
    )
    expect(init?.signal).toBeInstanceOf(AbortSignal)
  })

  it('isValidUcum puts the encoded unit in the path', async () => {
    const fetchFn = answering('true')
    await isValidUcum('mg/dL', { fetchFn })
    expect(urlOf(fetchFn)).toBe(`${UCUM_VALID_URL}mg%2FdL`)
  })

  it('isValidUcum encodes the brackets of mm[Hg]', async () => {
    const fetchFn = answering('true')
    await isValidUcum('mm[Hg]', { fetchFn })
    expect(urlOf(fetchFn)).toBe(`${UCUM_VALID_URL}mm%5BHg%5D`)
  })

  it('searchUcum asks for the terms with the default of 7 results', async () => {
    const fetchFn = answering(NOTHING)
    await searchUcum('kg/m2', { fetchFn })
    expect(urlOf(fetchFn)).toBe(
      `${UCUM_SEARCH_URL}?terms=kg%2Fm2&maxList=7&df=cs_code%2Cname`,
    )
  })

  it('searchUcum sends max', async () => {
    const fetchFn = answering(NOTHING)
    await searchUcum('milligram', { fetchFn, max: 12 })
    expect(urlOf(fetchFn)).toBe(
      `${UCUM_SEARCH_URL}?terms=milligram&maxList=12&df=cs_code%2Cname`,
    )
  })

  it('uses globalThis.fetch when no fetchFn is given', async () => {
    const fetchFn = answering('false')
    vi.stubGlobal('fetch', fetchFn)
    try {
      expect(await isValidUcum('years')).toEqual({ ok: true, value: false })
      expect(urlOf(fetchFn)).toBe(`${UCUM_VALID_URL}years`)
    } finally {
      vi.unstubAllGlobals()
    }
  })
})

describe('recorded answers', () => {
  it('searchLoinc reads a code with its unit and no type', async () => {
    expect(
      await searchLoinc('4548-4', { fetchFn: answering(HBA1C_SEARCH) }),
    ).toEqual({
      ok: true,
      value: [
        {
          code: '4548-4',
          display: 'Hemoglobin A1c/Hemoglobin.total in Blood',
          type: null,
          units: ['%'],
        },
      ],
    })
  })

  it('searchLoinc ignores synonyms if NLM sends them anyway', async () => {
    const result = await searchLoinc('4548-4', { fetchFn: answering(HBA1C) })
    expect(result.ok && result.value[0].type).toBe(null)
  })

  it('lookupLoinc reads the type from the synonyms', async () => {
    expect(await lookupLoinc('4548-4', { fetchFn: answering(HBA1C) })).toEqual({
      ok: true,
      value: {
        code: '4548-4',
        display: 'Hemoglobin A1c/Hemoglobin.total in Blood',
        type: 'quantitative',
        units: ['%'],
      },
    })
  })

  it('lookupLoinc reads a coded item whose units are null', async () => {
    expect(
      await lookupLoinc('72166-2', { fetchFn: answering(SMOKING) }),
    ).toEqual({
      ok: true,
      value: {
        code: '72166-2',
        display: 'Tobacco smoking status',
        type: 'nominal',
        units: [],
      },
    })
  })

  it('lookupLoinc gives null for an unknown code', async () => {
    expect(
      await lookupLoinc('99999-9', { fetchFn: answering(NOTHING) }),
    ).toEqual({ ok: true, value: null })
  })

  it('lookupLoinc gives null when no item matches exactly', async () => {
    expect(await lookupLoinc('548-4', { fetchFn: answering(HBA1C) })).toEqual({
      ok: true,
      value: null,
    })
  })

  it('searchLoinc gives an empty list when nothing is found', async () => {
    expect(await searchLoinc('zzzz', { fetchFn: answering(NOTHING) })).toEqual({
      ok: true,
      value: [],
    })
  })

  it('searchLoinc flattens several units and tolerates missing extras', async () => {
    const body = JSON.stringify([
      2,
      ['1-8', '2-6'],
      { units: [[{ unit: 'mg/dL' }, { unit: 'g/L' }]] },
      [
        ['1-8', 'First'],
        ['2-6', 'Second'],
      ],
    ])
    expect(await searchLoinc('x', { fetchFn: answering(body) })).toEqual({
      ok: true,
      value: [
        {
          code: '1-8',
          display: 'First',
          type: null,
          units: ['mg/dL', 'g/L'],
        },
        { code: '2-6', display: 'Second', type: null, units: [] },
      ],
    })
  })

  it('lookupLoinc gives a null type when the synonyms name no scale', async () => {
    const body = JSON.stringify([
      1,
      ['2756-5'],
      { RELATEDNAMES2: ['Chemistry; SmQn; UA'], units: [[{ unit: '[pH]' }]] },
      [['2756-5', 'pH of Urine']],
    ])
    const result = await lookupLoinc('2756-5', { fetchFn: answering(body) })
    expect(result.ok && result.value?.type).toBe(null)
    const bare = '[1,["2756-5"],null,[["2756-5","pH of Urine"]]]'
    const missing = await lookupLoinc('2756-5', { fetchFn: answering(bare) })
    expect(missing.ok && missing.value?.type).toBe(null)
  })

  it('lookupLoincTypes maps each code to the type of its synonyms', async () => {
    expect(
      await lookupLoincTypes(['2756-5', '8480-6', '72166-2', '99999-9'], {
        fetchFn: answering(TYPES),
      }),
    ).toEqual({
      ok: true,
      value: { '2756-5': null, '8480-6': 'quantitative', '72166-2': 'nominal' },
    })
  })

  it('lookupLoincTypes gives an empty map when NLM knows no code', async () => {
    expect(
      await lookupLoincTypes(['99999-9'], { fetchFn: answering(NO_TYPES) }),
    ).toEqual({ ok: true, value: {} })
  })

  it.each([
    ['Qn', 'quantitative'],
    ['SemiQn', 'quantitative'],
    ['Ord', 'ordinal'],
    ['OrdQn', 'ordinal'],
    ['Nom', 'nominal'],
    ['Nar', 'other'],
    ['Doc', 'other'],
    ['-', null],
  ])('lookupScale reads the scale %s as %s', async (scale, type) => {
    expect(
      await lookupScale('2756-5', { fetchFn: answering(scaleAnswer(scale)) }),
    ).toEqual({ ok: true, value: type })
  })

  it('lookupScale gives null for a 404', async () => {
    expect(
      await lookupScale('99999-9', { fetchFn: answering(NOT_FOUND, 404) }),
    ).toEqual({ ok: true, value: null })
    expect(
      await lookupScale('99999-9', { fetchFn: answering('', 404) }),
    ).toEqual({ ok: true, value: null })
  })

  it('lookupScale gives null when the scale property is missing', async () => {
    expect(await lookupScale('1-8', { fetchFn: answering(NO_SCALE) })).toEqual({
      ok: true,
      value: null,
    })
    expect(
      await lookupScale('1-8', { fetchFn: answering(scaleAnswer(null)) }),
    ).toEqual({ ok: true, value: null })
  })

  it('searchUcum reads codes and names', async () => {
    expect(await searchUcum('kg/m2', { fetchFn: answering(KG_M2) })).toEqual({
      ok: true,
      value: [
        { code: 'kg/m2', name: 'kilogram per square meter' },
        { code: 'kg/(s.m2)', name: 'kilogram per second per square meter' },
      ],
    })
  })

  it('isValidUcum reads true and false', async () => {
    expect(await isValidUcum('mg/dL', { fetchFn: answering('true') })).toEqual({
      ok: true,
      value: true,
    })
    expect(
      await isValidUcum('years', { fetchFn: answering('false\n') }),
    ).toEqual({ ok: true, value: false })
  })
})

describe('failures', () => {
  const calls = [
    ['searchLoinc', (fetchFn: typeof fetch) => searchLoinc('a', { fetchFn })],
    ['lookupLoinc', (fetchFn: typeof fetch) => lookupLoinc('1-8', { fetchFn })],
    ['isValidUcum', (fetchFn: typeof fetch) => isValidUcum('g', { fetchFn })],
    ['searchUcum', (fetchFn: typeof fetch) => searchUcum('g', { fetchFn })],
    [
      'lookupLoincTypes',
      (fetchFn: typeof fetch) => lookupLoincTypes(['1-8'], { fetchFn }),
    ],
    ['lookupScale', (fetchFn: typeof fetch) => lookupScale('1-8', { fetchFn })],
  ] as const

  it.each(calls)('%s gives ok false on a network error', async (_n, call) => {
    expect(await call(failing())).toEqual({ ok: false })
  })

  it.each(calls)('%s gives ok false on a 503', async (_n, call) => {
    expect(await call(answering(HBA1C, 503))).toEqual({ ok: false })
    expect(await call(answering('true', 503))).toEqual({ ok: false })
  })

  it.each(calls)('%s gives ok false on a malformed body', async (_n, call) => {
    expect(await call(answering('<html>Service down</html>'))).toEqual({
      ok: false,
    })
    expect(await call(answering('{"error":"no"}'))).toEqual({ ok: false })
  })

  it.each([
    '[1,["4548-4"]]',
    '["1",["4548-4"],null,[["4548-4","Name"]]]',
    '[1,"4548-4",null,[["4548-4","Name"]]]',
    '[1,["4548-4"],null,[]]',
    '[1,["4548-4"],null,["4548-4"]]',
    '[1,["4548-4"],null,[["4548-4"]]]',
    '[1,[4548],null,[[4548,"Name"]]]',
    '[1,["4548-4"],"extra",[["4548-4","Name"]]]',
  ])('a search answer of the wrong shape gives ok false: %s', async (body) => {
    expect(await searchLoinc('a', { fetchFn: answering(body) })).toEqual({
      ok: false,
    })
    expect(await searchUcum('a', { fetchFn: answering(body) })).toEqual({
      ok: false,
    })
  })

  it.each([
    '[1]',
    '["1",["1-8"],null]',
    '[1,"1-8",null]',
    '[1,[18],null]',
    '[1,["1-8"],"extra"]',
  ])('a type answer of the wrong shape gives ok false: %s', async (body) => {
    expect(
      await lookupLoincTypes(['1-8'], { fetchFn: answering(body) }),
    ).toEqual({ ok: false })
  })

  it.each(['[]', '{"resourceType":"Parameters"}', '{"parameter":"x"}'])(
    'a scale answer of the wrong shape gives ok false: %s',
    async (body) => {
      expect(await lookupScale('1-8', { fetchFn: answering(body) })).toEqual({
        ok: false,
      })
    },
  )

  it.each(calls)('%s gives ok false after the timeout', async (_n, call) => {
    const timeout = vi
      .spyOn(AbortSignal, 'timeout')
      .mockReturnValue(AbortSignal.abort(new DOMException('', 'TimeoutError')))
    try {
      expect(await call(hanging())).toEqual({ ok: false })
      expect(timeout).toHaveBeenCalledWith(LOOKUP_TIMEOUT_MS)
    } finally {
      timeout.mockRestore()
    }
  })

  it('the timeout is 8 seconds', () => {
    expect(LOOKUP_TIMEOUT_MS).toBe(8000)
  })
})

describe('the caller’s signal', () => {
  it('is combined with the timeout and passed to fetch', async () => {
    const fetchFn = answering('true')
    const controller = new AbortController()
    await isValidUcum('g', { fetchFn, signal: controller.signal })
    const signal = fetchFn.mock.calls[0]![1]?.signal
    expect(signal).toBeInstanceOf(AbortSignal)
    expect(signal?.aborted).toBe(false)
    controller.abort()
    expect(signal?.aborted).toBe(true)
  })

  it('rejects as fetch does when the caller aborts', async () => {
    const calls = [
      (opts: { fetchFn: typeof fetch; signal: AbortSignal }) =>
        searchLoinc('a', opts),
      (opts: { fetchFn: typeof fetch; signal: AbortSignal }) =>
        lookupLoinc('1-8', opts),
      (opts: { fetchFn: typeof fetch; signal: AbortSignal }) =>
        isValidUcum('g', opts),
      (opts: { fetchFn: typeof fetch; signal: AbortSignal }) =>
        searchUcum('g', opts),
      (opts: { fetchFn: typeof fetch; signal: AbortSignal }) =>
        lookupLoincTypes(['1-8'], opts),
      (opts: { fetchFn: typeof fetch; signal: AbortSignal }) =>
        lookupScale('1-8', opts),
    ]
    for (const call of calls) {
      const controller = new AbortController()
      const pending = call({ fetchFn: hanging(), signal: controller.signal })
      controller.abort()
      await expect(pending).rejects.toMatchObject({ name: 'AbortError' })
    }
  })

  it('rejects when the signal is already aborted', async () => {
    await expect(
      searchUcum('g', { fetchFn: hanging(), signal: AbortSignal.abort() }),
    ).rejects.toMatchObject({ name: 'AbortError' })
  })
})
