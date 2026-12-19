import type { Page } from '@playwright/test'
import { expect, panel, rail, test, topBar } from './fixtures.ts'

function collectErrors(page: Page): string[] {
  const errors: string[] = []
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text())
  })
  page.on('pageerror', (err) => errors.push(err.message))
  return errors
}

test('app loads with top bar, tool rail, canvas and side panel and no console errors', async ({
  page,
}) => {
  const errors = collectErrors(page)
  await page.goto('/')

  await expect(page).toHaveTitle('GraphCreator')
  const toolbar = topBar(page)
  await expect(toolbar).toBeVisible()
  await expect(
    toolbar.getByRole('textbox', { name: 'Graph name' }),
  ).toBeVisible()
  for (const name of [
    'New',
    'Open…',
    'Save',
    'Save as…',
    'Getting started',
    'Lessons',
    'Dark mode',
  ]) {
    await expect(
      toolbar.getByRole('button', { name, exact: true }),
    ).toBeVisible()
  }

  const tools = rail(page)
  await expect(tools).toBeVisible()
  for (const [name, key] of [
    ['Select', 'V'],
    ['Add node', 'N'],
    ['Connect', 'C'],
    ['Auto-layout', 'L'],
    ['Fit view', 'F'],
    ['Zoom in', '+'],
    ['Zoom out', '-'],
  ]) {
    const button = tools.getByRole('button', { name, exact: true })
    await expect(button).toBeVisible()
    await expect(button).toHaveAttribute('aria-keyshortcuts', key)
  }
  await expect(
    tools.getByRole('button', { name: 'Select', exact: true }),
  ).toHaveAttribute('aria-pressed', 'true')

  const canvas = page.getByRole('main', { name: 'Canvas' })
  await expect(canvas).toBeVisible()
  await expect(canvas.locator('.react-flow__pane')).toBeVisible()
  const box = await canvas.boundingBox()
  expect(box?.height).toBeGreaterThan(200)
  await expect(canvas.locator('.react-flow__controls')).toHaveCount(0)
  await expect(canvas.locator('.react-flow__minimap')).toHaveCount(0)
  await expect(canvas.locator('.react-flow__background')).toHaveCount(0)
  await expect(
    page.getByRole('main', { name: 'Canvas' }).getByRole('status'),
  ).toHaveText('Saved in this browser')

  await expect(panel(page)).toBeVisible()
  await expect(panel(page)).toContainText('Nothing selected.')
  await expect(page.getByRole('complementary', { name: 'Lesson' })).toHaveCount(
    0,
  )
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(toolbar.getByRole('button', { name: /warning/ })).toHaveCount(0)
  await expect(page.locator('html')).not.toHaveClass(/\bdark\b/)
  expect(errors).toEqual([])
})

test.describe('theme', () => {
  test.use({ colorScheme: 'dark' })

  test('starts light and the toggle switches to dark and back', async ({
    page,
  }) => {
    const errors = collectErrors(page)
    await page.goto('/')
    const html = page.locator('html')
    const flow = page.locator('.react-flow')
    const toggle = topBar(page).getByRole('button', { name: 'Dark mode' })
    await expect(html).not.toHaveClass(/\bdark\b/)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')

    await toggle.click()
    await expect(html).toHaveClass(/\bdark\b/)
    await expect(flow).toHaveClass(/\bdark\b/)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')
    await expect(flow).toHaveCSS('background-color', 'rgb(17, 26, 24)')
    await page
      .locator('.react-flow__pane')
      .dblclick({ position: { x: 200, y: 200 } })
    await expect(page.locator('.react-flow__node')).toHaveCount(1)

    await page.reload()
    await expect(html).toHaveClass(/\bdark\b/)
    await expect(toggle).toHaveAttribute('aria-pressed', 'true')

    await toggle.click()
    await expect(html).not.toHaveClass(/\bdark\b/)
    await expect(flow).not.toHaveClass(/\bdark\b/)
    await expect(toggle).toHaveAttribute('aria-pressed', 'false')
    expect(errors).toEqual([])
  })
})

test('the light canvas uses the --canvas token', async ({ page }) => {
  await page.goto('/')
  await expect(page.locator('.react-flow')).toHaveCSS(
    'background-color',
    'rgb(243, 248, 247)',
  )
})

test('the sidebar links to the GitHub repository in a new tab', async ({
  page,
}) => {
  await page.goto('/')
  const link = page
    .getByRole('navigation', { name: 'Sidebar' })
    .getByRole('link', { name: 'GitHub' })
  await expect(link).toHaveAttribute(
    'href',
    'https://github.com/BartvanderWoude/GraphCreator',
  )
  await expect(link).toHaveAttribute('target', '_blank')
  await expect(link).toHaveAttribute('rel', 'noopener noreferrer')
})

test('the panel borders can be dragged, and the sidebar snaps to icons near the edge', async ({
  page,
}) => {
  await page.goto('/')
  const sidebar = page.getByRole('navigation', { name: 'Sidebar' })
  const handle = page.getByRole('separator', { name: 'Resize sidebar' })
  const width = async () => (await sidebar.boundingBox())!.width
  const dragTo = async (name: string, x: number) => {
    const box = (await page.getByRole('separator', { name }).boundingBox())!
    await page.mouse.move(box.x + box.width / 2, 300)
    await page.mouse.down()
    await page.mouse.move(x, 300, { steps: 5 })
    await page.mouse.up()
  }

  expect(await width()).toBe(208)
  await dragTo('Resize sidebar', 260)
  expect(await width()).toBe(260)
  await dragTo('Resize sidebar', 80)
  expect(await width()).toBe(56)
  await expect(sidebar.getByRole('button', { name: 'Select' })).toBeVisible()
  await expect(sidebar.getByText('Select')).toHaveCount(0)

  await page.reload()
  expect(await width()).toBe(56)
  await handle.focus()
  await page.keyboard.press('ArrowRight')
  expect(await width()).toBe(176)

  const panelBox = async () =>
    (await page
      .getByRole('complementary', { name: 'Side panel' })
      .boundingBox())!
  const before = await panelBox()
  await dragTo('Resize side panel', before.x - 100)
  expect((await panelBox()).width).toBe(before.width + 100)
})

test('panels widen until the canvas column is at its minimum, and the side panel snaps shut', async ({
  page,
}) => {
  await page.goto('/')
  const side = page.getByRole('complementary', { name: 'Side panel' })
  const show = page.getByRole('button', { name: 'Show side panel' })
  const centreWidth = async () =>
    (await page.locator('[data-centre]').boundingBox())!.width
  const dragTo = async (name: string, x: number) => {
    const box = (await page.getByRole('separator', { name }).boundingBox())!
    await page.mouse.move(box.x + box.width / 2, 300)
    await page.mouse.down()
    await page.mouse.move(x, 300, { steps: 5 })
    await page.mouse.up()
  }
  const viewport = page.viewportSize()!

  await dragTo('Resize side panel', 0)
  expect(await centreWidth()).toBe(240)
  expect((await side.boundingBox())!.width).toBe(viewport.width - 208 - 240)

  await dragTo('Resize side panel', viewport.width - 400)
  await dragTo('Resize sidebar', viewport.width)
  expect(await centreWidth()).toBe(240)

  await dragTo('Resize side panel', viewport.width - 30)
  await expect(side).toHaveCount(0)
  await expect(show).toBeVisible()
  expect(
    (await page
      .getByRole('separator', { name: 'Resize side panel' })
      .getAttribute('aria-valuenow'))!,
  ).toBe('28')

  await page.reload()
  await expect(side).toHaveCount(0)
  await show.click()
  await expect(side).toBeVisible()
  expect((await side.boundingBox())!.width).toBe(280)
  await expect(show).toHaveCount(0)
})

test('the saved indicator says when browser storage is blocked', async ({
  page,
}) => {
  await page.addInitScript(() => {
    Object.defineProperty(globalThis, 'localStorage', {
      get() {
        throw new Error('SecurityError: access to localStorage is denied.')
      },
    })
  })
  const errors = collectErrors(page)
  await page.goto('/')
  await expect(page.getByRole('dialog')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toHaveCount(0)
  await expect(
    page.getByRole('main', { name: 'Canvas' }).getByRole('status'),
  ).toHaveText('Not saved: browser storage is blocked')
  await page
    .locator('.react-flow__pane')
    .dblclick({ position: { x: 200, y: 200 } })
  await expect(page.locator('.react-flow__node')).toHaveCount(1)
  expect(errors).toEqual([])
})
