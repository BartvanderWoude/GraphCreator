import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const US_PDF =
  'https://lhncbc.nlm.nih.gov/assets/files/LOINC_1.6_Top2000CommonLabResultsUS3.pdf'
const SI_VALUE_SET =
  'https://fhir.ch/ig/ch-lab-order/ValueSet-top-2000-lab-observations-si.json'
const LOINC_SEARCH =
  'https://clinicaltables.nlm.nih.gov/api/loinc_items/v3/search'
const TX_LOOKUP = 'https://tx.fhir.org/r4/CodeSystem/$lookup'
const OUT = 'src/data/commonLoinc.json'
const FIXTURES = 'src/model/__fixtures__/loincSearch'
const AT_ONCE = 4
const SI_FIRST = ['14682-9', '718-7', '2823-3']
const FIXTURE_NAMES = [
  'HbA1c',
  'creatinine',
  'glucose',
  'cholesterol',
  'sodium',
  'potassium',
  'hemoglobin',
  'CRP',
  'systolic blood pressure',
  'heart rate',
  'body weight',
  'body height',
  'body temperature',
  'BMI',
  'smoking',
  'alcohol',
]

const SYNONYM_TYPES = {
  Quantitative: 'quantitative',
  Ordinal: 'ordinal',
  Nominal: 'nominal',
  Narrative: 'other',
  Document: 'other',
}

const SCALE_TYPES = {
  Qn: 'quantitative',
  SemiQn: 'quantitative',
  Ord: 'ordinal',
  OrdQn: 'ordinal',
  Nom: 'nominal',
  Nar: 'other',
  Doc: 'other',
  Multi: 'other',
  Set: 'other',
}

function typeFromSynonyms(synonyms) {
  if (typeof synonyms !== 'string') return null
  for (const part of synonyms.split(';')) {
    const word = part.trim()
    if (Object.hasOwn(SYNONYM_TYPES, word)) return SYNONYM_TYPES[word]
  }
  return null
}

function typeFromScale(scale) {
  if (typeof scale !== 'string') return null
  return Object.hasOwn(SCALE_TYPES, scale) ? SCALE_TYPES[scale] : null
}

const pause = () => new Promise((done) => setTimeout(done, 1500))

async function download(url) {
  const response = await fetch(url)
  if (response.status !== 200) {
    throw new Error(`${url} answered ${response.status}`)
  }
  return Buffer.from(await response.arrayBuffer())
}

async function usRanks() {
  const dir = mkdtempSync(join(tmpdir(), 'common-loinc-'))
  const pdf = join(dir, 'us.pdf')
  writeFileSync(pdf, await download(US_PDF))
  const text = execFileSync('pdftotext', ['-layout', pdf, '-'], {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  })
  const ranks = new Map()
  let rankColumn = -1
  for (const line of text.split('\n')) {
    const header = line.indexOf('Rank')
    if (header !== -1 && line.includes('LOINC #')) {
      rankColumn = header
      continue
    }
    const row = /^\s*(?:\d+\s+)?(\d{1,7}-\d)\s{2,}\S/.exec(line)
    if (!row || rankColumn === -1) continue
    const rank = rankNear(line, rankColumn)
    if (rank !== null && !ranks.has(row[1])) ranks.set(row[1], rank)
  }
  return ranks
}

function rankNear(line, column) {
  let best = null
  for (const match of line.matchAll(/(?<=\s)\d{1,4}(?=\s)/g)) {
    const start = match.index
    const end = start + match[0].length
    if (end < column - 8 || start > column + 6) continue
    const distance = Math.abs(end - (column + 4))
    if (best === null || distance < best.distance) {
      best = { distance, value: Number(match[0]) }
    }
  }
  return best === null ? null : best.value
}

async function siRanks() {
  const valueSet = JSON.parse((await download(SI_VALUE_SET)).toString('utf8'))
  const codes = valueSet.compose.include.flatMap((part) =>
    (part.concept ?? []).map((concept) => concept.code),
  )
  for (const [index, code] of SI_FIRST.entries()) {
    if (codes[index] !== code) {
      throw new Error(
        `The SI list does not start with ${SI_FIRST.join(', ')}, so it may not be in rank order.`,
      )
    }
  }
  const ranks = new Map()
  for (const [index, code] of codes.entries()) {
    if (!ranks.has(code)) ranks.set(code, index + 1)
  }
  return ranks
}

function searchUrl(terms, exact, max) {
  const params = new URLSearchParams({ terms })
  if (exact) params.set('sf', 'LOINC_NUM')
  else params.set('type', 'question')
  params.set('maxList', String(max))
  params.set('df', 'LOINC_NUM,LONG_COMMON_NAME')
  params.set('ef', exact ? 'RELATEDNAMES2,units' : 'units')
  return `${LOINC_SEARCH}?${params.toString()}`
}

async function searchItems(terms, exact, max) {
  const url = searchUrl(terms, exact, max)
  let body = null
  for (let attempt = 0; attempt < 4 && body === null; attempt += 1) {
    try {
      const response = await fetch(url)
      if (response.status === 200) body = await response.json()
    } catch {
      body = null
    }
    if (body === null) await pause()
  }
  if (body === null) throw new Error(`No answer for ${url}`)
  const [, , extra, rows] = body
  return rows.map(([code, display], index) => ({
    code,
    display,
    synonyms: extra?.RELATEDNAMES2?.[index] ?? null,
    units: (extra?.units?.[index] ?? [])
      .map((entry) => entry?.unit)
      .filter((unit) => typeof unit === 'string'),
  }))
}

function scaleOf(body) {
  for (const parameter of body?.parameter ?? []) {
    if (parameter?.name !== 'property') continue
    const parts = parameter.part ?? []
    const code = parts.find((part) => part?.name === 'code')
    if (code?.valueCode !== 'SCALE_TYP') continue
    const description = parts.find((part) => part?.name === 'description')
    return description?.valueString ?? null
  }
  return null
}

async function lookupScale(code) {
  const params = new URLSearchParams({
    system: 'http://loinc.org',
    code,
    property: 'SCALE_TYP',
  })
  const url = `${TX_LOOKUP}?${params.toString()}`
  for (let attempt = 0; attempt < 4; attempt += 1) {
    try {
      const response = await fetch(url, {
        headers: { Accept: 'application/fhir+json' },
      })
      if (response.status === 404) return { ok: true, scale: null }
      if (response.status === 200) {
        return { ok: true, scale: scaleOf(await response.json()) }
      }
    } catch {
      await pause()
      continue
    }
    await pause()
  }
  return { ok: false, scale: null }
}

async function inBatches(items, work) {
  const results = new Array(items.length)
  let next = 0
  async function worker() {
    while (next < items.length) {
      const index = next
      next += 1
      results[index] = await work(items[index])
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, worker))
  return results
}

async function buildList() {
  const [us, si] = await Promise.all([usRanks(), siRanks()])
  const codes = [...new Set([...si.keys(), ...us.keys()])]
  let dropped = 0
  const looked = await inBatches(codes, async (code) => {
    const items = await searchItems(code, true, 5)
    return items.find((item) => item.code === code) ?? null
  })
  const kept = codes
    .map((code, index) => ({ code, item: looked[index] }))
    .filter(({ item }) => {
      const drop = item === null || /^deprecated/i.test(item.display)
      if (drop) dropped += 1
      return !drop
    })
  const scales = await inBatches(kept, ({ code }) => lookupScale(code))
  const types = { quantitative: 0, ordinal: 0, nominal: 0, other: 0, null: 0 }
  const sources = { scale: 0, synonyms: 0, none: 0, txFailed: 0 }
  const entries = []
  for (const [index, { code, item }] of kept.entries()) {
    const answer = scales[index]
    if (!answer.ok) sources.txFailed += 1
    const fromScale = typeFromScale(answer.scale)
    const type = fromScale ?? typeFromSynonyms(item.synonyms)
    if (fromScale !== null) sources.scale += 1
    else if (type !== null) sources.synonyms += 1
    else sources.none += 1
    types[String(type)] += 1
    const entry = {
      code,
      display: item.display,
      type,
      unit: item.units[0] ?? null,
    }
    if (si.has(code)) entry.si = si.get(code)
    if (us.has(code)) entry.us = us.get(code)
    entries.push(entry)
  }
  const best = (entry) => Math.min(entry.si ?? Infinity, entry.us ?? Infinity)
  entries.sort(
    (a, b) => best(a) - best(b) || a.code.localeCompare(b.code, 'en'),
  )
  mkdirSync('src/data', { recursive: true })
  const lines = entries.map((entry) => `  ${JSON.stringify(entry)}`)
  writeFileSync(OUT, `[\n${lines.join(',\n')}\n]\n`)
  console.log(
    `SI edition: ${si.size} codes. US edition: ${us.size} codes. Dropped: ${dropped}. Written: ${entries.length} to ${OUT}.`,
  )
  console.log(
    `Types: ${Object.entries(types)
      .map(([type, count]) => `${type} ${count}`)
      .join(', ')}.`,
  )
  console.log(
    `Type from tx.fhir.org's scale: ${sources.scale}. From NLM's synonyms: ${sources.synonyms}. None: ${sources.none}. tx.fhir.org failed: ${sources.txFailed}.`,
  )
}

async function buildFixtures() {
  mkdirSync(FIXTURES, { recursive: true })
  for (const name of FIXTURE_NAMES) {
    const items = (await searchItems(name, false, 500)).map(
      ({ code, display, units }) => ({ code, display, type: null, units }),
    )
    const file = join(
      FIXTURES,
      `${name.toLowerCase().replaceAll(' ', '-')}.json`,
    )
    writeFileSync(file, `${JSON.stringify(items)}\n`)
    console.log(`${name}: ${items.length} results to ${file}.`)
  }
}

const command = process.argv[2] ?? 'list'
if (command === 'list') await buildList()
else if (command === 'fixtures') await buildFixtures()
else throw new Error('Use "list" or "fixtures".')
