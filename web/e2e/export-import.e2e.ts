// Account → Your data: export JSON, then import the same file
// (PLAN.md §8.1). Import copies records in with new ids.

import { expect, test } from '@playwright/test'
import { add, openAccount, signUp } from './helpers'

test('export JSON and import it back', async ({ page }) => {
  const email = `e2e-export-${Date.now()}@example.com`
  const title = 'Survives export and import'
  await signUp(page, email)
  await page.getByRole('link', { name: 'Inbox' }).click()
  await add(page, title)

  const account = await openAccount(page)
  const pending = page.waitForEvent('download')
  await account.getByRole('button', { name: 'Export JSON' }).click()
  const download = await pending
  const path = await download.path()
  if (!path) throw new Error('export download had no path')

  await account
    .locator('input[accept="application/json,.json"]')
    .setInputFiles(path)
  await expect(account.getByText(/Imported 1 to-do/)).toBeVisible({
    timeout: 15_000,
  })

  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Inbox' }).click()
  await expect(page.getByText(title, { exact: true })).toHaveCount(2)
})
