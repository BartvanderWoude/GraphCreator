import type { Page } from '@playwright/test'
import {
  AUTOSAVE_KEY,
  addNodeAt,
  circle,
  connect,
  edges,
  expect,
  nameField,
  nodes,
  pane,
  panel,
  stored,
  test,
  topBar,
} from './fixtures.ts'

const lessonPanel = (page: Page) =>
  page.getByRole('complementary', { name: 'Lesson' })
const nextButton = (page: Page) =>
  lessonPanel(page).getByRole('button', { name: 'Next', exact: true })
const indicator = (page: Page) =>
  page.getByRole('main', { name: 'Canvas' }).getByRole('status')

const autosaveWrites = (page: Page) =>
  page.evaluate(
    () => (globalThis as unknown as { __writes: string[] }).__writes,
  )

async function startTour(page: Page) {
  await topBar(page).getByRole('button', { name: 'Getting started' }).click()
  await expect(lessonPanel(page)).toBeVisible()
}

async function expectStep(page: Page, n: number, title: string) {
  await expect(lessonPanel(page)).toContainText(`LESSON · STEP ${n} OF 5`)
  await expect(lessonPanel(page).getByRole('heading')).toHaveText(title)
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key: string) => {
    const w = globalThis as unknown as { __writes: string[] }
    w.__writes = []
    const proto = Object.getPrototypeOf(localStorage) as {
      setItem(k: string, v: string): void
    }
    const setItem = proto.setItem
    proto.setItem = function (k: string, v: string) {
      if (k === key) w.__writes.push(v)
      return setItem.call(this, k, v)
    }
  }, AUTOSAVE_KEY)
  await page.goto('/')
  await expect(pane(page)).toBeVisible()

  await addNodeAt(page, 200, 200)
  await nameField(page).fill('Age')
  await nameField(page).press('Enter')
  await expect.poll(() => stored(page)).toContain('name: Age')
})

test('the tour enables Next only after each action, and Finish restores the earlier graph', async ({
  page,
}) => {
  const writesBefore = (await autosaveWrites(page)).length
  await startTour(page)
  await expect(nodes(page)).toHaveCount(0)
  await expect(indicator(page)).toHaveText('Practice graph: not saved')

  await expectStep(page, 1, 'Add a variable')
  await expect(lessonPanel(page).getByRole('status')).toHaveText(
    'Try it: Double-click the canvas, or press N and click.',
  )
  await expect(
    lessonPanel(page).getByRole('button', { name: 'Back' }),
  ).toBeDisabled()
  await expect(nextButton(page)).toBeDisabled()
  await addNodeAt(page, 200, 200)
  await expect(lessonPanel(page).getByRole('status')).toHaveText('Done.')
  await expect(nextButton(page)).toBeEnabled()
  await nextButton(page).click()

  await expectStep(page, 2, 'Name it')
  await expect(nextButton(page)).toBeDisabled()
  await nameField(page).fill('Smoking')
  await nameField(page).press('Enter')
  await expect(nextButton(page)).toBeEnabled()
  await nextButton(page).click()

  await expectStep(page, 3, 'Draw a cause')
  await expect(nextButton(page)).toBeDisabled()
  await addNodeAt(page, 450, 200)
  await nameField(page).fill('Birth weight')
  await nameField(page).press('Enter')
  await connect(page, 'Smoking', 'Birth weight')
  await expect(edges(page)).toHaveCount(1)
  await expect(nextButton(page)).toBeEnabled()
  await nextButton(page).click()

  await expectStep(page, 4, 'Give it a role')
  await expect(nextButton(page)).toBeDisabled()
  await circle(page, 'Smoking').click()
  await panel(page).getByRole('combobox', { name: 'Role' }).click()
  await page.getByRole('option', { name: 'Exposure', exact: true }).click()
  await expect(circle(page, 'Smoking')).toHaveAttribute('data-role', 'exposure')
  await expect(nextButton(page)).toBeEnabled()
  await nextButton(page).click()

  await expectStep(page, 5, 'Done')
  await expect(lessonPanel(page).getByRole('status')).toHaveCount(0)
  const finish = lessonPanel(page).getByRole('button', { name: 'Finish' })
  await expect(finish).toBeEnabled()
  await finish.click()

  await expect(lessonPanel(page)).toHaveCount(0)
  await expect(circle(page, 'Age')).toBeVisible()
  await expect(nodes(page)).toHaveCount(1)
  await expect(edges(page)).toHaveCount(0)
  await expect(indicator(page)).toHaveText('Saved in this browser')

  await expect
    .poll(async () => (await autosaveWrites(page)).length)
    .toBeGreaterThan(writesBefore)
  for (const text of await autosaveWrites(page)) {
    expect(text).not.toContain('Smoking')
    expect(text).not.toContain('Birth weight')
  }
  expect(await stored(page)).toContain('name: Age')

  await page.reload()
  await expect(circle(page, 'Age')).toBeVisible()
  await expect(nodes(page)).toHaveCount(1)
})

test('closing the lesson restores the earlier graph and nothing practised is stored', async ({
  page,
}) => {
  await startTour(page)
  await addNodeAt(page, 200, 200)
  await nameField(page).fill('Smoking')
  await nameField(page).press('Enter')
  await page.waitForTimeout(1000)
  expect(await stored(page)).not.toContain('Smoking')

  await lessonPanel(page).getByRole('button', { name: 'Close lesson' }).click()
  await expect(lessonPanel(page)).toHaveCount(0)
  await expect(circle(page, 'Age')).toBeVisible()
  await expect(circle(page, 'Smoking')).toHaveCount(0)
  await page.waitForTimeout(1000)
  for (const text of await autosaveWrites(page)) {
    expect(text).not.toContain('Smoking')
  }
  expect(await stored(page)).toContain('name: Age')
})

test('New and Open… are disabled during the lesson; Save and Save as… work', async ({
  page,
}) => {
  const button = (name: string) =>
    topBar(page).getByRole('button', { name, exact: true })
  await startTour(page)
  await expect(button('New')).toBeDisabled()
  await expect(button('Open…')).toBeDisabled()
  await expect(button('Save')).toBeEnabled()

  await button('New').locator('..').hover()
  await expect(
    page.getByRole('tooltip', { name: 'Not available during a lesson.' }),
  ).toBeVisible()

  await button('Save as…').click()
  for (const item of ['GraphCreator…', 'dagitty…']) {
    await expect(
      page.getByRole('menuitem', { name: item }),
    ).not.toHaveAttribute('aria-disabled', 'true')
  }
  await page.keyboard.press('Escape')

  await lessonPanel(page).getByRole('button', { name: 'Close lesson' }).click()
  await expect(button('New')).toBeEnabled()
  await expect(button('Open…')).toBeEnabled()
})

test('the sidebar starts as icons in a lesson, can be dragged wider, and returns to its own width afterwards', async ({
  page,
}) => {
  const sidebar = page.getByRole('navigation', { name: 'Sidebar' })
  const handle = page.getByRole('separator', { name: 'Resize sidebar' })
  const width = async () => (await sidebar.boundingBox())!.width
  const dragTo = async (x: number) => {
    const box = (await handle.boundingBox())!
    await page.mouse.move(box.x + box.width / 2, 300)
    await page.mouse.down()
    await page.mouse.move(x, 300, { steps: 5 })
    await page.mouse.up()
  }

  expect(await width()).toBe(208)
  await startTour(page)
  expect(await width()).toBe(56)

  await dragTo(240)
  expect(await width()).toBe(240)
  await expect(sidebar.getByText('Getting started')).toBeVisible()
  await dragTo(60)
  expect(await width()).toBe(56)
  await handle.focus()
  await page.keyboard.press('ArrowRight')
  expect(await width()).toBe(176)

  await lessonPanel(page).getByRole('button', { name: 'Close lesson' }).click()
  await expect(lessonPanel(page)).toHaveCount(0)
  expect(await width()).toBe(208)
})

test('the lesson panel border can be dragged until the canvas column is at its minimum, and the width is kept', async ({
  page,
}) => {
  const handle = page.getByRole('separator', { name: 'Resize lesson panel' })
  const width = async () => (await lessonPanel(page).boundingBox())!.width
  const dragBy = async (dx: number) => {
    const box = (await handle.boundingBox())!
    const x = box.x + box.width / 2
    await page.mouse.move(x, 300)
    await page.mouse.down()
    await page.mouse.move(x + dx, 300, { steps: 5 })
    await page.mouse.up()
  }

  await startTour(page)
  expect(await width()).toBe(300)
  await dragBy(80)
  expect(await width()).toBe(380)
  await dragBy(2000)
  expect((await page.locator('[data-centre]').boundingBox())!.width).toBe(240)
  expect(await width()).toBeGreaterThan(480)
  await dragBy(-600)
  expect(await width()).toBe(240)
  await handle.focus()
  await page.keyboard.press('ArrowRight')
  expect(await width()).toBe(256)

  await lessonPanel(page).getByRole('button', { name: 'Close lesson' }).click()
  await startTour(page)
  expect(await width()).toBe(256)
})
