// Inbox snapshots in light and dark (PLAN.md §16 visual).

import { expect, test, type Page } from '@playwright/test'
import { settingsButton, signUp } from './helpers'

async function setAppearance(page: Page, theme: 'light' | 'dark') {
  await settingsButton(page).click()
  await page.getByLabel('Appearance').selectOption(theme)
  await page.keyboard.press('Escape')
  await expect(page.getByLabel('Appearance')).toHaveCount(0)
}

test('Inbox in light and dark', async ({ page }) => {
  const email = `e2e-visual-${Date.now()}@example.com`
  await signUp(page, email)
  await page.getByRole('link', { name: 'Inbox' }).click()
  await expect(page.getByRole('heading', { name: 'Inbox' })).toBeVisible()
  await page.evaluate(() => document.fonts.ready)

  const mask = [page.locator(`[title="${email}"]`)]

  await setAppearance(page, 'light')
  await expect(page).toHaveScreenshot('inbox-light.png', { mask })

  await setAppearance(page, 'dark')
  await expect(page).toHaveScreenshot('inbox-dark.png', { mask })
})
