// Find names untitled projects and areas the way the sidebar does, and
// the project ⋯ menu matches the sidebar right-click menu (#83).

import { expect, test, type Page } from '@playwright/test'
import { signUp } from './helpers'

const PROJECT_MENU = [
  'Add Heading',
  'Complete Project',
  'Not now',
  'Convert to To-Do',
  'Move to Trash',
] as const

async function newList(page: Page, name: 'New Project' | 'New Area') {
  await page.getByRole('button', { name: 'New List' }).click()
  await page.getByRole('menuitem', { name }).click()
}

async function findQuery(page: Page, query: string) {
  await page.keyboard.press('Escape')
  await page.keyboard.press('ControlOrMeta+f')
  const find = page.getByRole('combobox', { name: 'Find' })
  await expect(find).toBeVisible()
  await find.fill(query)
}

async function menuLabels(page: Page) {
  return (await page.getByRole('menuitem').allInnerTexts()).map((t) => t.trim())
}

test('Find uses New Project and New Area, and project menus match', async ({
  page,
}) => {
  await signUp(page, `find-menus-${Date.now()}@example.com`)

  await newList(page, 'New Project')
  await expect(page.getByLabel('Project title')).toHaveAttribute(
    'placeholder',
    'New Project',
  )
  await page.getByRole('link', { name: 'Inbox' }).click()
  await expect(page).toHaveURL(/\/inbox$/)

  await newList(page, 'New Area')
  await expect(page.getByLabel('Area title')).toHaveAttribute(
    'placeholder',
    'New Area',
  )
  await page.getByRole('link', { name: 'Inbox' }).click()

  await findQuery(page, 'New Project')
  await expect(page.getByRole('option', { name: /New Project/ })).toBeVisible()
  await findQuery(page, 'New Area')
  await expect(page.getByRole('option', { name: /New Area/ })).toBeVisible()
  await findQuery(page, 'Untitled')
  await expect(page.getByRole('option', { name: /New Project/ })).toBeVisible()
  await expect(page.getByRole('option', { name: /New Area/ })).toBeVisible()
  await page.keyboard.press('Escape')

  const sidebar = page.getByRole('navigation', { name: 'Lists' })
  const projectLink = sidebar.getByRole('link', { name: 'New Project' })
  await projectLink.click({ button: 'right' })
  await expect(page.getByRole('menuitem', { name: 'Not now' })).toBeVisible()
  const sidebarItems = await menuLabels(page)
  expect(sidebarItems).toEqual([...PROJECT_MENU])
  await page.keyboard.press('Escape')

  await page.getByRole('link', { name: 'Inbox' }).click()
  await projectLink.click({ button: 'right' })
  await page.getByRole('menuitem', { name: 'Add Heading' }).click()
  await expect(page).toHaveURL(/\/project\//)
  await expect(page.getByLabel('Project title')).toBeVisible()
  await expect(
    page.getByRole('textbox', { name: 'Heading', exact: true }),
  ).toBeVisible()

  await page.getByRole('button', { name: 'Project actions' }).click()
  await expect(page.getByRole('menuitem', { name: 'Not now' })).toBeVisible()
  expect(await menuLabels(page)).toEqual([...PROJECT_MENU])
})
