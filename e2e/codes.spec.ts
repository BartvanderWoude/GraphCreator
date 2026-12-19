import type { Page } from '@playwright/test'
import {
  addNodeAt,
  expect,
  mockNlm,
  nameField,
  panel,
  stored,
  test,
  type NlmAnswers,
} from './fixtures.ts'

const HBA1C = {
  code: '4548-4',
  display: 'Hemoglobin A1c/Hemoglobin.total in Blood',
  datatype: 'REAL',
  units: ['%'],
}
const HBA1C_HPLC = {
  code: '17856-6',
  display: 'Hemoglobin A1c/Hemoglobin.total in Blood by HPLC',
  datatype: 'REAL',
  units: ['%'],
}
const SMOKING = {
  code: '72166-2',
  display: 'Tobacco smoking status',
  datatype: 'CNE',
}

const NLM: NlmAnswers = {
  loinc: [HBA1C, HBA1C_HPLC, SMOKING],
  ucum: [
    { code: 'mg/dL', name: 'milligram per deciliter' },
    { code: 'a', name: 'year' },
  ],
  validUnits: ['%', 'a', 'g', 'mg/dL'],
}

const codes = (page: Page) => panel(page).getByRole('group', { name: 'Codes' })

async function choose(page: Page, label: string, option: string) {
  await panel(page).getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

async function addNamedNode(page: Page, name: string) {
  await addNodeAt(page, 300, 200)
  await nameField(page).fill(name)
  await nameField(page).press('Enter')
}

async function open(page: Page, answers: NlmAnswers = NLM) {
  const requests = await mockNlm(page, answers)
  await page.goto('/')
  return requests
}

test('a node name brings suggestions, and Add fills the type and unit in one undo step', async ({
  page,
}) => {
  await open(page)
  await addNamedNode(page, 'Hemoglobin A1c')

  const suggested = codes(page).getByRole('list', {
    name: 'Suggested for "Hemoglobin A1c"',
  })
  await expect(suggested.getByRole('listitem')).toHaveCount(2)
  await suggested.getByRole('button', { name: 'Add 4548-4' }).click()

  await expect(
    codes(page).getByRole('listitem', { name: 'LOINC 4548-4' }),
  ).toBeVisible()
  await expect(panel(page).getByRole('combobox', { name: 'Type' })).toHaveText(
    'Quantitative',
  )
  await expect(panel(page).getByRole('textbox', { name: 'Unit' })).toHaveValue(
    '%',
  )
  await expect(
    page.getByText(
      'Added LOINC 4548-4. Set the type to Quantitative and the unit to %.',
    ),
  ).toBeVisible()
  await expect(codes(page).locator('[data-status="ok"]')).toBeVisible()
  await expect
    .poll(() => stored(page))
    .toContain(
      '{system: loinc, code: 4548-4, display: Hemoglobin A1c/Hemoglobin.total in Blood}',
    )

  await page.getByRole('button', { name: 'Undo', exact: true }).click()
  await expect(
    codes(page).getByRole('list', { name: 'Codes', exact: true }),
  ).toHaveCount(0)
  await expect(panel(page).getByRole('textbox', { name: 'Unit' })).toHaveCount(
    0,
  )
})

test('the dialog searches, adds a code by hand and refuses a duplicate', async ({
  page,
}) => {
  await open(page)
  await addNamedNode(page, 'Smoker')
  await codes(page).getByRole('button', { name: 'Find a code' }).click()

  const dialog = page.getByRole('dialog', { name: 'Find a code for "Smoker"' })
  const search = dialog.getByRole('searchbox', {
    name: 'Search for a measurement',
  })
  await expect(search).toHaveValue('Smoker')
  await expect(dialog.getByRole('status')).toContainText(
    'No measurements found for "Smoker".',
  )
  await search.fill('smoking')
  await dialog.getByRole('button', { name: /Tobacco smoking status/ }).click()
  await expect(dialog).toHaveCount(0)
  await expect(
    codes(page).getByRole('listitem', { name: 'LOINC 72166-2' }),
  ).toBeVisible()
  await expect(panel(page).getByRole('combobox', { name: 'Type' })).toHaveText(
    'Nominal',
  )

  await codes(page).getByRole('button', { name: 'Find a code' }).click()
  await dialog.getByRole('button', { name: 'Enter a code by hand' }).click()
  await dialog.getByRole('combobox', { name: 'System' }).click()
  await page.getByRole('option', { name: 'SNOMED CT', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Code' }).fill('44054007')
  await expect(dialog.getByRole('status')).toContainText(
    'This has a wrong check digit.',
  )
  await dialog.getByRole('textbox', { name: 'Code' }).fill('44054006')
  await dialog
    .getByRole('textbox', { name: 'Label (optional)' })
    .fill('Diabetes mellitus type 2')
  await dialog.getByRole('button', { name: 'Add code' }).click()
  await expect(
    codes(page).getByRole('listitem', { name: 'SNOMED CT 44054006' }),
  ).toBeVisible()
  await expect(page.getByText('Added SNOMED CT 44054006.')).toBeVisible()
  await expect
    .poll(() => stored(page))
    .toContain(
      '{system: snomed, code: "44054006", display: Diabetes mellitus type 2}',
    )

  await codes(page).getByRole('button', { name: 'Find a code' }).click()
  await dialog.getByRole('button', { name: 'Enter a code by hand' }).click()
  await dialog.getByRole('combobox', { name: 'System' }).click()
  await page.getByRole('option', { name: 'SNOMED CT', exact: true }).click()
  await dialog.getByRole('textbox', { name: 'Code' }).fill('44054006')
  await expect(dialog.getByRole('status')).toHaveText(
    'This variable already has that code.',
  )
  await expect(dialog.getByRole('button', { name: 'Add code' })).toBeDisabled()
})

test('a wrong check digit and an unknown code show as warnings', async ({
  page,
}) => {
  await open(page)
  await addNamedNode(page, 'Lab value')
  const dialog = page.getByRole('dialog', {
    name: 'Find a code for "Lab value"',
  })
  for (const code of ['4548-5', '1234-4']) {
    await codes(page).getByRole('button', { name: 'Find a code' }).click()
    await dialog.getByRole('button', { name: 'Enter a code by hand' }).click()
    await dialog.getByRole('textbox', { name: 'Code' }).fill(code)
    await dialog.getByRole('button', { name: 'Add code' }).click()
  }
  await expect(codes(page).locator('[data-status="warning"]')).toHaveCount(2)
  await page.getByRole('button', { name: /warnings?$/ }).click()
  const issues = page.getByRole('dialog')
  await expect(issues).toContainText(
    'The LOINC code "4548-5" of "Lab value" has a wrong check digit.',
  )
  await expect(issues).toContainText(
    'LOINC does not know the code "1234-4" of "Lab value".',
  )
})

test('a unit that is not UCUM offers the fix, and the fix keeps the old text as the label', async ({
  page,
}) => {
  await open(page)
  await addNamedNode(page, 'Age')
  await choose(page, 'Type', 'Quantitative')
  const unit = panel(page).getByRole('textbox', { name: 'Unit' })
  await unit.fill('years')
  await unit.press('Enter')

  await panel(page)
    .getByRole('button', { name: 'Use "a" and keep "years" as the label' })
    .click()
  await expect(unit).toHaveValue('a')
  await expect(
    panel(page).getByRole('textbox', { name: 'Label (optional)' }),
  ).toHaveValue('years')
  await expect(panel(page).locator('[data-status="ok"]')).toBeVisible()
  await expect.poll(() => stored(page)).toContain('unit: a\n')
  await expect.poll(() => stored(page)).toContain('unit_label: years\n')
})

test('the unit box finds UCUM units by name', async ({ page }) => {
  await open(page)
  await addNamedNode(page, 'Glucose')
  await choose(page, 'Type', 'Quantitative')
  const unit = panel(page).getByRole('textbox', { name: 'Unit' })
  await unit.pressSequentially('milligram')
  await panel(page)
    .getByRole('button', { name: 'mg/dL milligram per deciliter' })
    .click()
  await expect(unit).toHaveValue('mg/dL')
  await unit.fill('zzz')
  await expect(panel(page).getByRole('status')).toHaveText(
    'No unit found for "zzz".',
  )
  await expect.poll(() => stored(page)).toContain('unit: mg/dL\n')
})

test('when the code service is down, codes are not checked and the graph is still stored', async ({
  page,
}) => {
  await open(page, { down: true })
  await addNamedNode(page, 'HbA1c')
  await codes(page).getByRole('button', { name: 'Find a code' }).click()
  const dialog = page.getByRole('dialog', { name: 'Find a code for "HbA1c"' })
  await expect(dialog.getByRole('alert')).toHaveText(
    'Could not reach the code service. Check your connection and try again.',
  )
  await dialog.getByRole('button', { name: 'Enter a code by hand' }).click()
  await dialog.getByRole('textbox', { name: 'Code' }).fill('4548-4')
  await dialog.getByRole('button', { name: 'Add code' }).click()

  await expect(codes(page).locator('[data-status="unchecked"]')).toBeVisible()
  await expect
    .poll(() => stored(page))
    .toContain('{system: loinc, code: 4548-4}')
})

test('a stored graph with codes opens again and is checked', async ({
  page,
}) => {
  const yaml = [
    'schema: graphcreator/0.2',
    'nodes:',
    '  - name: HbA1c',
    '    type: quantitative',
    '    codes:',
    '      - {system: loinc, code: 4548-4, display: Wrong label}',
    '    unit: "%"',
    '    unit_label: percent',
    '    pos: [200, 200]',
    'edges: []',
    '',
  ].join('\n')
  await page.addInitScript(
    ([key, text]) => {
      if (localStorage.getItem(key) === null) localStorage.setItem(key, text)
    },
    ['graphcreator:current', yaml],
  )
  const requests = await open(page)
  await page.locator('.react-flow__node').click()
  await expect(
    codes(page).getByRole('listitem', { name: 'LOINC 4548-4' }),
  ).toBeVisible()
  await expect(codes(page).locator('[data-status="warning"]')).toBeVisible()
  await expect(
    panel(page).getByRole('textbox', { name: 'Label (optional)' }),
  ).toHaveValue('percent')
  expect(requests.some((url) => url.includes('isValidUCUM/%25'))).toBe(true)
  expect(await stored(page)).toBe(yaml)
})

test('a locked graph shows its codes read-only and asks for no suggestions', async ({
  page,
}) => {
  const requests = await open(page)
  await addNamedNode(page, 'Hemoglobin A1c')
  await codes(page).getByRole('button', { name: 'Add 4548-4' }).click()
  await page.getByRole('button', { name: 'Lock graph' }).click()
  await page.locator('.react-flow__node').click()

  await expect(
    codes(page).getByRole('listitem', { name: 'LOINC 4548-4' }),
  ).toBeVisible()
  await expect(codes(page).getByRole('button')).toHaveCount(1)
  await expect(
    codes(page).getByRole('button', { name: 'About codes' }),
  ).toBeVisible()
  const before = requests.length
  await page.waitForTimeout(500)
  expect(requests.length).toBe(before)
})

test('nothing is sent to the code service during a lesson', async ({
  page,
}) => {
  const requests = await open(page)
  await page.getByRole('button', { name: 'Getting started' }).click()
  await expect(
    page.getByRole('complementary', { name: 'Lesson' }),
  ).toBeVisible()
  await page.waitForTimeout(800)
  expect(requests).toEqual([])
})

const suggestedCodes = (page: Page, name: string) =>
  codes(page)
    .getByRole('list', { name: `Suggested for "${name}"` })
    .getByRole('listitem')

test('the usual code comes first although the code service lists it last', async ({
  page,
}) => {
  await open(page, {
    loinc: [
      {
        code: '55454-3',
        display: 'Deprecated Hemoglobin A1c in Blood',
        datatype: 'REAL',
        also: 'HbA1c',
      },
      {
        code: '41960-6',
        display: 'Type of HbA1c measurement device',
        datatype: 'ST',
      },
      {
        code: '86910-7',
        display: 'Hemoglobin A1c/Hemoglobin.total goal Blood',
        datatype: 'REAL',
        units: ['%'],
        also: 'HbA1c',
      },
      { ...HBA1C_HPLC, also: 'HbA1c' },
      { ...HBA1C, also: 'HbA1c' },
    ],
  })
  await addNamedNode(page, 'HbA1c')

  const rows = suggestedCodes(page, 'HbA1c')
  await expect(rows).toHaveCount(2)
  await expect(rows.nth(0)).toHaveAccessibleName('LOINC 4548-4')
  await expect(rows.nth(0)).toContainText('%')
  await expect(rows.nth(1)).toHaveAccessibleName('LOINC 17856-6')

  await codes(page).getByRole('button', { name: 'More…' }).click()
  const results = page
    .getByRole('dialog', { name: 'Find a code for "HbA1c"' })
    .getByRole('list', { name: 'Measurements' })
    .getByRole('listitem')
  await expect(results).toHaveCount(5)
  await expect(results.nth(0)).toContainText('LOINC 4548-4')
  await expect(results.nth(4)).toContainText(/Deprecated|device|goal/)
})

test('both unit versions are suggested, and the unit of the node decides which is first', async ({
  page,
}) => {
  await open(page, { ...NLM, validUnits: ['mg/dL', 'umol/L'] })
  await addNamedNode(page, 'creatinine')

  const rows = suggestedCodes(page, 'creatinine')
  await expect(rows).toHaveCount(4)
  await expect(rows.nth(0)).toHaveAccessibleName('LOINC 14682-9')
  await expect(rows.nth(0)).toContainText('umol/L')
  await expect(rows.nth(1)).toHaveAccessibleName('LOINC 2160-0')
  await expect(rows.nth(1)).toContainText('mg/dL')

  await choose(page, 'Type', 'Quantitative')
  const unit = panel(page).getByRole('textbox', { name: 'Unit' })
  await unit.fill('mg/dL')
  await unit.press('Enter')
  await expect(rows.nth(0)).toHaveAccessibleName('LOINC 2160-0')
  await expect(rows.nth(1)).toHaveAccessibleName('LOINC 14682-9')
})

test('common measurements are still suggested when the code service is down', async ({
  page,
}) => {
  await open(page, { down: true })
  await addNamedNode(page, 'creatinine')

  const rows = suggestedCodes(page, 'creatinine')
  await expect(rows.nth(0)).toHaveAccessibleName('LOINC 14682-9')
  await rows.nth(0).getByRole('button', { name: 'Add 14682-9' }).click()
  await expect(
    codes(page).getByRole('listitem', { name: 'LOINC 14682-9' }),
  ).toBeVisible()
  await expect(panel(page).getByRole('textbox', { name: 'Unit' })).toHaveValue(
    'umol/L',
  )
})
