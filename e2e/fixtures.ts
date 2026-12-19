import { test as base, expect, type Locator, type Page } from '@playwright/test'

export { expect }

export const AUTOSAVE_KEY = 'graphcreator:current'
export const WELCOMED_KEY = 'graphcreator:welcomed'

export interface NlmLoinc {
  code: string
  display: string
  datatype?: string
  units?: string[]
  also?: string
}

export interface NlmAnswers {
  loinc?: NlmLoinc[]
  ucum?: { code: string; name: string }[]
  validUnits?: string[]
  anyUnitValid?: boolean
  down?: boolean
}

const NLM_TABLES = 'https://clinicaltables.nlm.nih.gov/**'
const NLM_UCUM = 'https://ucum.nlm.nih.gov/**'

export async function mockNlm(page: Page, answers: NlmAnswers = {}) {
  const requests: string[] = []
  const loinc = answers.loinc ?? []
  const ucum = answers.ucum ?? []
  const valid = new Set(answers.validUnits ?? [])
  await page.unroute(NLM_TABLES)
  await page.unroute(NLM_UCUM)
  await page.route(NLM_TABLES, async (route) => {
    const url = new URL(route.request().url())
    requests.push(url.href)
    if (answers.down) return route.abort()
    const terms = (url.searchParams.get('terms') ?? '').toLowerCase()
    if (url.pathname.includes('/loinc_items/')) {
      const exact = url.searchParams.get('sf') === 'LOINC_NUM'
      const hits = loinc.filter((item) =>
        exact
          ? item.code.toLowerCase() === terms
          : `${item.code} ${item.display} ${item.also ?? ''}`
              .toLowerCase()
              .includes(terms),
      )
      const max = Number(url.searchParams.get('maxList') ?? '7')
      hits.splice(max)
      return route.fulfill({
        json: [
          hits.length,
          hits.map((h) => h.code),
          {
            datatype: hits.map((h) => h.datatype ?? null),
            units: hits.map((h) =>
              h.units ? h.units.map((unit) => ({ unit })) : null,
            ),
          },
          hits.map((h) => [h.code, h.display]),
        ],
      })
    }
    const hits = ucum.filter((u) =>
      `${u.code} ${u.name}`.toLowerCase().includes(terms),
    )
    return route.fulfill({
      json: [
        hits.length,
        hits.map((h) => h.code),
        null,
        hits.map((h) => [h.code, h.name]),
      ],
    })
  })
  await page.route(NLM_UCUM, async (route) => {
    const url = new URL(route.request().url())
    requests.push(url.href)
    if (answers.down) return route.abort()
    const unit = decodeURIComponent(url.pathname.split('/').pop() ?? '')
    return route.fulfill({
      contentType: 'text/plain',
      body: answers.anyUnitValid || valid.has(unit) ? 'true' : 'false',
    })
  })
  return requests
}

export const test = base.extend({
  page: async ({ page }, provide) => {
    await mockNlm(page, { anyUnitValid: true })
    await page.addInitScript(
      (key) => localStorage.setItem(key, '1'),
      WELCOMED_KEY,
    )
    await provide(page)
  },
})

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

export function circle(page: Page, name: string): Locator {
  return node(page, name).getByRole('img', { name: circleName(name) })
}

function circleName(name: string): RegExp {
  return new RegExp(`^${escapeRegExp(name)}, \\w+$`)
}

export function node(page: Page, name: string): Locator {
  return page
    .locator('.react-flow__node')
    .filter({ has: page.getByRole('img', { name: circleName(name) }) })
}

export const nodes = (page: Page) => page.locator('.react-flow__node')
export const edges = (page: Page) => page.locator('.react-flow__edge')
export const pane = (page: Page) => page.locator('.react-flow__pane')

export const shell = (page: Page) => page.locator('[data-shell]')
export const topBar = shell
export const rail = shell
export const panel = (page: Page) =>
  page.getByRole('complementary', { name: 'Side panel' })
export const nameField = (page: Page) =>
  panel(page).getByRole('textbox', { name: 'Name', exact: true })

export const stored = (page: Page) =>
  page.evaluate((key) => localStorage.getItem(key), AUTOSAVE_KEY)

export async function centre(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Element has no bounding box.')
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

export async function diameterPx(locator: Locator) {
  const box = await locator.boundingBox()
  if (!box) throw new Error('Element has no bounding box.')
  return box.width
}

export async function addNodeAt(page: Page, x: number, y: number) {
  await pane(page).dblclick({ position: { x, y } })
}

export async function connect(page: Page, from: string, to: string) {
  const s = node(page, from)
  const box = await s.boundingBox()
  if (!box) throw new Error(`Node "${from}" has no bounding box.`)
  const sc = { x: box.x + box.width / 2, y: box.y + box.height / 2 }
  const t = await centre(node(page, to))
  const length = Math.hypot(t.x - sc.x, t.y - sc.y)
  const out = box.width / 2 + 3.5
  const start = {
    x: sc.x + ((t.x - sc.x) / length) * out,
    y: sc.y + ((t.y - sc.y) / length) * out,
  }
  await page.mouse.move(start.x, start.y)
  await page.mouse.down()
  await page.mouse.move(t.x, t.y, { steps: 10 })
  await page.mouse.up()
}

export async function clickEdgeBetween(page: Page, from: string, to: string) {
  const s = await centre(node(page, from))
  const t = await centre(node(page, to))
  await page.mouse.click((s.x + t.x) / 2, (s.y + t.y) / 2)
}

export async function clickEmptyCanvas(page: Page) {
  await pane(page).click({ position: { x: 20, y: 20 } })
}

export async function viewport(page: Page) {
  const style =
    (await page.locator('.react-flow__viewport').getAttribute('style')) ?? ''
  const m = /translate\(([-\d.e]+)px, ([-\d.e]+)px\) scale\(([-\d.e]+)\)/.exec(
    style,
  )
  if (!m) throw new Error(`Unexpected viewport style: ${style}`)
  return { x: Number(m[1]), y: Number(m[2]), zoom: Number(m[3]) }
}
