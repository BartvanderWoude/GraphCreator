import { readFileSync } from 'node:fs'
import path from 'node:path'
import type { Download, Locator, Page } from '@playwright/test'
import {
  AUTOSAVE_KEY,
  circle,
  edges,
  expect,
  node,
  pane,
  panel,
  rail,
  test,
  topBar,
} from './fixtures.ts'

const DISPLAY_KEY = 'graphcreator:display'

const SWITCHES = [
  ['signs', 'Signs'],
  ['signColors', 'Sign colors'],
  ['strength', 'Strength'],
  ['forms', 'Forms'],
  ['types', 'Variable types'],
  ['dashedLatent', 'Dashed latent'],
] as const

type Key = (typeof SWITCHES)[number][0]

const DISPLAY_GRAPH = `schema: graphcreator/0.2
name: Display options
nodes:
  - name: Smoking
    role: exposure
    type: nominal
    levels: ["no", "yes"]
    pos: [0, 0]
  - name: Stress
    role: latent
    form: smooth
    pos: [0, 240]
  - name: Weight
    role: outcome
    type: quantitative
    subtype: continuous
    form: linear
    pos: [320, 120]
edges:
  - from: Smoking
    to: Weight
    sign: positive
    strength: large
  - from: Stress
    to: Weight
    sign: negative
`

const LOCKED = readFileSync(
  path.join(import.meta.dirname, '../src/model/__fixtures__/locked.dag.yaml'),
  'utf8',
)

async function openGraph(page: Page, yaml: string, first: string) {
  await page.addInitScript(([key, text]) => localStorage.setItem(key, text), [
    AUTOSAVE_KEY,
    yaml,
  ] as const)
  await page.goto('/')
  await expect(circle(page, first)).toBeVisible()
}

const displaySwitch = (page: Page, key: Key) =>
  panel(page).locator(`#display-${key}`)

async function switchOn(page: Page, key: Key) {
  await displaySwitch(page, key).click()
  await expect(displaySwitch(page, key)).toBeChecked()
}

const lines = (page: Page) =>
  page.locator('.react-flow__edge-path.gc-edge-path')
const arrows = (page: Page) => page.locator('.gc-edge-arrow')
const badges = (page: Page) => page.locator('.gc-sign-badge')

const exportDialog = (page: Page) =>
  page.getByRole('dialog', { name: 'Export image' })

async function exportSvg(page: Page, legend = false): Promise<string> {
  await topBar(page)
    .getByRole('button', { name: 'Export…', exact: true })
    .click()
  const dialog = exportDialog(page)
  await expect(
    dialog.getByRole('img', { name: 'Preview of the image' }),
  ).toBeVisible()
  const box = dialog.getByRole('checkbox', { name: 'Legend' })
  if ((await box.isChecked()) !== legend) await box.click()
  const pending = page.waitForEvent('download')
  await dialog.getByRole('button', { name: 'Download' }).click()
  const d: Download = await pending
  const text = readFileSync(await d.path()).toString('utf8')
  await page.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  return text
}

test('the Edit tab shows the six switches, all off, until a node is selected', async ({
  page,
}) => {
  await openGraph(page, DISPLAY_GRAPH, 'Smoking')
  const section = panel(page).getByRole('region', { name: 'Display' })
  await expect(section).toBeVisible()
  for (const [key, label] of SWITCHES) {
    const sw = displaySwitch(page, key)
    await expect(sw).toBeVisible()
    await expect(sw).not.toBeChecked()
    await expect(
      panel(page).getByRole('switch', { name: label, exact: true }),
    ).toBeVisible()
  }
  await expect(section.getByRole('switch')).toHaveCount(6)
  const ids = await section
    .getByRole('switch')
    .evaluateAll((els) => els.map((e) => e.id))
  expect(ids).toEqual(SWITCHES.map(([key]) => `display-${key}`))

  await expect(badges(page)).toHaveCount(0)
  await expect(page.locator('.gc-mark')).toHaveCount(0)
  await expect(page.locator('[data-tone]')).toHaveCount(0)
  await expect(page.locator('[data-dashed]')).toHaveCount(0)

  await circle(page, 'Smoking').click()
  await expect(section).toHaveCount(0)
  await pane(page).click({ position: { x: 700, y: 500 } })
  await expect(section).toBeVisible()
})

test('each switch changes the canvas', async ({ page }) => {
  await openGraph(page, DISPLAY_GRAPH, 'Smoking')
  await expect(edges(page)).toHaveCount(2)
  const positive = lines(page).and(page.locator('[data-tone="positive"]'))

  await switchOn(page, 'signs')
  await expect(badges(page)).toHaveCount(2)
  await expect(page.getByRole('img', { name: 'Positive effect' })).toHaveText(
    '+',
  )
  await expect(page.getByRole('img', { name: 'Negative effect' })).toHaveText(
    '−',
  )
  await expect(badges(page).first()).not.toHaveAttribute('data-tone')

  await switchOn(page, 'signColors')
  await expect(lines(page).and(page.locator('[data-tone]'))).toHaveCount(2)
  await expect(positive).toHaveCount(1)
  await expect(
    lines(page).and(page.locator('[data-tone="negative"]')),
  ).toHaveCount(1)
  await expect(arrows(page).and(page.locator('[data-tone]'))).toHaveCount(2)
  await expect(
    page.getByRole('img', { name: 'Positive effect' }),
  ).toHaveAttribute('data-tone', 'positive')
  await expect(positive).toHaveCSS('stroke', 'rgb(21, 128, 61)')
  await expect(
    lines(page).and(page.locator('[data-tone="negative"]')),
  ).toHaveCSS('stroke', 'rgb(185, 28, 28)')

  const markerOf = (l: Locator) =>
    page.locator('.react-flow__edge').filter({ has: l }).locator('marker')
  const negative = lines(page).and(page.locator('[data-tone="negative"]'))
  await expect(positive).toHaveCSS('stroke-width', '1.5px')
  await expect(markerOf(positive)).toHaveAttribute('markerWidth', '9')
  await switchOn(page, 'strength')
  await expect(positive).toHaveCSS('stroke-width', '4.5px')
  await expect(markerOf(positive)).toHaveAttribute('markerWidth', '15')
  await expect(markerOf(positive)).toHaveAttribute('markerHeight', '15')
  await expect(negative).toHaveCSS('stroke-width', '1.5px')
  await expect(markerOf(negative)).toHaveAttribute('markerWidth', '9')

  await switchOn(page, 'forms')
  await expect(page.locator('.gc-form-mark')).toHaveCount(2)
  await expect(
    node(page, 'Weight').getByRole('img', { name: 'Functional form: Linear' }),
  ).toBeVisible()
  await expect(
    node(page, 'Stress').getByRole('img', { name: 'Functional form: Smooth' }),
  ).toHaveAttribute('title', 'Functional form: Smooth')
  await expect(node(page, 'Smoking').locator('.gc-mark')).toHaveCount(0)

  await switchOn(page, 'types')
  await expect(page.locator('.gc-type-mark')).toHaveCount(2)
  await expect(
    node(page, 'Smoking').getByRole('img', {
      name: 'Variable type: Nominal',
    }),
  ).toHaveText('N')
  await expect(
    node(page, 'Weight').getByRole('img', {
      name: 'Variable type: Quantitative',
    }),
  ).toHaveText('Q')
  await expect(node(page, 'Stress').locator('.gc-type-mark')).toHaveCount(0)

  await switchOn(page, 'dashedLatent')
  await expect(page.locator('.gc-circle[data-dashed]')).toHaveCount(1)
  await expect(circle(page, 'Stress')).toHaveAttribute('data-dashed', '')
  await expect(circle(page, 'Stress')).toHaveCSS('border-top-style', 'dashed')
  await expect(circle(page, 'Smoking')).toHaveCSS('border-top-style', 'solid')

  await displaySwitch(page, 'signs').click()
  await expect(badges(page)).toHaveCount(0)
  await displaySwitch(page, 'forms').click()
  await expect(page.locator('.gc-form-mark')).toHaveCount(0)
})

test('an untyped node with a form shows its warning dot at the top left', async ({
  page,
}) => {
  await openGraph(page, DISPLAY_GRAPH, 'Smoking')
  const stress = circle(page, 'Stress')
  const dot = node(page, 'Stress').getByRole('img', {
    name: 'No variable type',
  })

  const c = await stress.boundingBox()
  let d = await dot.boundingBox()
  if (!c || !d) throw new Error('No bounding box.')
  expect(d.x + d.width / 2).toBeGreaterThan(c.x + c.width / 2)

  await switchOn(page, 'forms')
  const mark = node(page, 'Stress').getByRole('img', {
    name: 'Functional form: Smooth',
  })
  await expect(mark).toBeVisible()
  d = await dot.boundingBox()
  const m = await mark.boundingBox()
  if (!d || !m) throw new Error('No bounding box.')
  const cx = c.x + c.width / 2
  const cy = c.y + c.height / 2
  expect(d.x + d.width / 2).toBeLessThan(cx)
  expect(d.y + d.height / 2).toBeLessThan(cy)
  expect(m.x + m.width / 2).toBeGreaterThan(cx)
  expect(m.y + m.height / 2).toBeLessThan(cy)
  expect(d.x + d.width).toBeLessThan(m.x)
})

test('the switches survive a reload', async ({ page }) => {
  await openGraph(page, DISPLAY_GRAPH, 'Smoking')
  await switchOn(page, 'signs')
  await switchOn(page, 'types')
  await switchOn(page, 'dashedLatent')
  await expect
    .poll(() => page.evaluate((key) => localStorage.getItem(key), DISPLAY_KEY))
    .toBe(
      JSON.stringify({
        signs: true,
        signColors: false,
        strength: false,
        forms: false,
        types: true,
        dashedLatent: true,
      }),
    )

  await page.reload()
  await expect(circle(page, 'Smoking')).toBeVisible()
  for (const [key] of SWITCHES) {
    const on = key === 'signs' || key === 'types' || key === 'dashedLatent'
    if (on) await expect(displaySwitch(page, key)).toBeChecked()
    else await expect(displaySwitch(page, key)).not.toBeChecked()
  }
  await expect(badges(page)).toHaveCount(2)
  await expect(page.locator('.gc-type-mark')).toHaveCount(2)
  await expect(circle(page, 'Stress')).toHaveAttribute('data-dashed', '')
  await expect(page.locator('.gc-form-mark')).toHaveCount(0)
})

test('the switches work on a locked graph and leave the graph alone', async ({
  page,
}) => {
  await openGraph(page, LOCKED, 'Maternal smoking')
  await expect(
    rail(page).getByRole('button', { name: 'Lock graph' }),
  ).toHaveAttribute('aria-pressed', 'true')
  const before = await page.evaluate(
    (key) => localStorage.getItem(key),
    AUTOSAVE_KEY,
  )

  await expect(displaySwitch(page, 'types')).toBeEnabled()
  await switchOn(page, 'types')
  await expect(
    node(page, 'Maternal smoking').getByRole('img', {
      name: 'Variable type: Nominal',
    }),
  ).toHaveText('N')
  await expect(
    node(page, 'Birth weight').getByRole('img', {
      name: 'Variable type: Quantitative',
    }),
  ).toHaveText('Q')
  await switchOn(page, 'signColors')
  await expect(
    lines(page).and(page.locator('[data-tone="neutral"]')),
  ).toHaveCount(1)

  expect(
    await page.evaluate((key) => localStorage.getItem(key), AUTOSAVE_KEY),
  ).toBe(before)
  await expect(rail(page).getByRole('button', { name: 'Undo' })).toBeDisabled()
})

test('an exported SVG follows the switches and lists them in the legend', async ({
  page,
}) => {
  await openGraph(page, DISPLAY_GRAPH, 'Smoking')

  const plain = await exportSvg(page, true)
  expect(plain).not.toContain('#15803d')
  expect(plain).not.toContain('#b91c1c')
  expect(plain).not.toContain('stroke-dasharray')
  expect(plain).not.toContain('>+</text>')
  expect(plain).not.toContain('>N</text>')
  expect(plain).not.toContain('>Q</text>')
  expect(plain).not.toContain('stroke-width="4.5"')
  for (const label of [
    'Positive effect',
    'Large effect',
    'Linear',
    'Nominal',
  ]) {
    expect(plain).not.toContain(`>${label}</text>`)
  }

  for (const [key] of SWITCHES) await switchOn(page, key)

  const svg = await exportSvg(page, false)
  expect(svg).toContain('stroke="#15803d" stroke-width="4.5"')
  expect(svg).toContain('stroke="#b91c1c" stroke-width="1.5"')
  expect(svg.match(/>\+<\/text>/g)).toHaveLength(1)
  expect(svg.match(/>−<\/text>/g)).toHaveLength(1)
  expect(svg.match(/stroke-dasharray="5 3"/g)).toHaveLength(1)
  expect(svg.match(/>Q<\/text>/g)).toHaveLength(1)
  expect(svg.match(/>N<\/text>/g)).toHaveLength(1)
  expect(svg.match(/stroke-linecap="round"/g)).toHaveLength(2)
  expect(svg).not.toContain('Positive effect')

  const withLegend = await exportSvg(page, true)
  const rows = [
    'Positive effect',
    'Negative effect',
    'Large effect',
    'No strength',
    'Linear',
    'Smooth',
    'Quantitative',
    'Nominal',
  ]
  const at = rows.map((label) => withLegend.indexOf(`>${label}</text>`))
  for (const i of at) expect(i).toBeGreaterThan(0)
  expect([...at].sort((a, b) => a - b)).toEqual(at)
  expect(withLegend).not.toContain('>No sign</text>')
  expect(withLegend).toContain('stroke-dasharray="2 1.5"')

  await displaySwitch(page, 'strength').click()
  await displaySwitch(page, 'types').click()
  const fewer = await exportSvg(page, true)
  expect(fewer).toContain('>Positive effect</text>')
  expect(fewer).toContain('>Linear</text>')
  expect(fewer).not.toContain('>Large effect</text>')
  expect(fewer).not.toContain('>Nominal</text>')
  expect(fewer).not.toContain('stroke-width="4.5"')
})
