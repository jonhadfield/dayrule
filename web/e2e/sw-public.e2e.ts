// Public Help/Privacy/Terms must stay off the SPA shell when a service worker
// controls the page (otherwise locked/signed-out screens "refresh" in place).

import { expect, test, type Page } from '@playwright/test'
import { signUp } from './helpers'

async function waitUntilControlled(page: Page) {
  await page.goto('/')
  await expect
    .poll(async () =>
      page.evaluate(async () => {
        const reg = await navigator.serviceWorker.getRegistration()
        return Boolean(reg)
      }),
    )
    .toBe(true)
  const controlled = await page.evaluate(
    () => navigator.serviceWorker.controller != null,
  )
  if (!controlled) await page.reload()
  await expect
    .poll(async () =>
      page.evaluate(() => navigator.serviceWorker.controller != null),
    )
    .toBe(true)
}

test('Help, Privacy and Terms stay public under the service worker', async ({
  page,
}) => {
  await waitUntilControlled(page)
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()

  await page.getByRole('link', { name: 'Privacy', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Privacy', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toHaveCount(0)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible()
  await page.getByRole('link', { name: 'Terms', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Terms', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toHaveCount(0)

  await page.goto('/help/data')
  await expect(
    page.getByRole('heading', { name: 'Your data', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Sign in' })).toHaveCount(0)

  const email = `sw-public-${Date.now()}@example.com`
  await signUp(page, email)
  await page.reload()
  await expect(page.getByRole('heading', { name: 'Unlock' })).toBeVisible()
  await expect
    .poll(async () =>
      page.evaluate(() => navigator.serviceWorker.controller != null),
    )
    .toBe(true)

  await page.getByRole('link', { name: 'Privacy', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Privacy', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Unlock' })).toHaveCount(0)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Unlock' })).toBeVisible()
  await page.getByRole('link', { name: 'Terms', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Terms', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Unlock' })).toHaveCount(0)

  await page.goto('/')
  await expect(page.getByRole('heading', { name: 'Unlock' })).toBeVisible()
  await page.getByRole('link', { name: 'Help', exact: true }).click()
  await expect(
    page.getByRole('heading', { name: 'Help', exact: true }),
  ).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Unlock' })).toHaveCount(0)
})
