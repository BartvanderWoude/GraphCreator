import { describe, expect, it, vi } from 'vitest'
import {
  isValidUcum,
  LOINC_SEARCH_MAX,
  LOINC_SEARCH_URL,
  LOOKUP_TIMEOUT_MS,
  lookupLoinc,
  searchLoinc,
  searchUcum,
  UCUM_SEARCH_URL,
  UCUM_VALID_URL,
} from './terminology'

const HBA1C =
  '[1,["4548-4"],{"datatype":["REAL"],"units":[[{"unit":"%"}]]},[["4548-4","Hemoglobin A1c/Hemoglobin.total in Blood"]]]'
const SMOKING =
  '[1,["72166-2"],{"datatype":["CNE"],"units":[null]},[["72166-2","Tobacco smoking status"]]]'
const NOTHING = '[0,[],null,[]]'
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
      `${LOINC_SEARCH_URL}?terms=HbA1c&type=question&maxList=7&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=datatype%2Cunits`,
    )
  })

  it('searchLoinc caps max at LOINC_SEARCH_MAX', async () => {
    const fetchFn = answering(NOTHING)
    await searchLoinc('glucose', { fetchFn, max: 9000 })
    expect(LOINC_SEARCH_MAX).toBe(500)
    expect(urlOf(fetchFn)).toBe(
      `${LOINC_SEARCH_URL}?terms=glucose&type=question&maxList=500&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=datatype%2Cunits`,
    )
  })

  it('searchLoinc encodes the terms and sends max', async () => {
    const fetchFn = answering(NOTHING)
    await searchLoinc('blood pressure & pulse', { fetchFn, max: 3 })
    expect(urlOf(fetchFn)).toBe(
      `${LOINC_SEARCH_URL}?terms=blood+pressure+%26+pulse&type=question&maxList=3&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=datatype%2Cunits`,
    )
  })

  it('lookupLoinc searches the code field with 5 results', async () => {
    const fetchFn = answering(HBA1C)
    await lookupLoinc('4548-4', { fetchFn })
    const url = urlOf(fetchFn)
    expect(url).toBe(
      `${LOINC_SEARCH_URL}?terms=4548-4&sf=LOINC_NUM&maxList=5&df=LOINC_NUM%2CLONG_COMMON_NAME&ef=datatype%2Cunits`,
    )
    expect(Object.fromEntries(new URL(url).searchParams)).toEqual({
      terms: '4548-4',
      sf: 'LOINC_NUM',
      maxList: '5',
      df: 'LOINC_NUM,LONG_COMMON_NAME',
      ef: 'datatype,units',
    })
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
  it('searchLoinc reads a numeric code with its unit', async () => {
    expect(await searchLoinc('4548-4', { fetchFn: answering(HBA1C) })).toEqual({
      ok: true,
      value: [
        {
          code: '4548-4',
          display: 'Hemoglobin A1c/Hemoglobin.total in Blood',
          type: 'quantitative',
          units: ['%'],
        },
      ],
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
      { datatype: ['REAL'], units: [[{ unit: 'mg/dL' }, { unit: 'g/L' }]] },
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
          type: 'quantitative',
          units: ['mg/dL', 'g/L'],
        },
        { code: '2-6', display: 'Second', type: 'other', units: [] },
      ],
    })
  })

  it('reads the code type from the data type for now', async () => {
    const body = JSON.stringify([
      4,
      ['1-8', '2-6', '3-4', '4-2'],
      { datatype: ['REAL', 'CWE', 'ST', 'CNE'], units: [null, null] },
      [
        ['1-8', 'First'],
        ['2-6', 'Second'],
        ['3-4', 'Third'],
        ['4-2', 'Fourth'],
      ],
    ])
    const result = await searchLoinc('x', { fetchFn: answering(body) })
    expect(result.ok && result.value.map((item) => item.type)).toEqual([
      'quantitative',
      'nominal',
      'other',
      'nominal',
    ])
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
