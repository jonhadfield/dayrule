// Signed-in vault survives an offline reload under the service worker
// (PLAN.md §16: install PWA, offline reload).

import { expect, test, type Page } from '@playwright/test'
import { add, PASSWORD, signUp } from './helpers'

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

async function unlock(page: Page) {
  await expect(page.getByRole('heading', { name: 'Unlock' })).toBeVisible()
  await page.getByLabel('Password').fill(PASSWORD)
  await page.getByRole('button', { name: 'Unlock' }).click()
  await expect(page.getByRole('link', { name: 'Inbox' })).toBeVisible({
    timeout: 30_000,
  })
}

/** Encrypted IndexedDB writes are queued; reload before they finish loses the last keystrokes. */
async function waitForPersistedVault(page: Page) {
  let previous = ''
  await expect
    .poll(
      async () => {
        const dump = await page.evaluate(async () => {
          const name = (await indexedDB.databases())
            .map((d) => d.name)
            .find((n) => n?.startsWith('dayrule-data-'))
          if (!name) return ''
          const db = await new Promise<IDBDatabase>((resolve, reject) => {
            const req = indexedDB.open(name)
            req.onsuccess = () => resolve(req.result)
            req.onerror = () => reject(req.error)
          })
          try {
            const rows = await new Promise<unknown[]>((resolve, reject) => {
              const tx = db.transaction('records', 'readonly')
              const req = tx.objectStore('records').getAll()
              req.onsuccess = () => resolve(req.result as unknown[])
              req.onerror = () => reject(req.error)
            })
            return JSON.stringify(rows)
          } finally {
            db.close()
          }
        })
        const stable = dump.length > 2 && dump === previous
        previous = dump
        return stable
      },
      { timeout: 15_000 },
    )
    .toBe(true)
}

test('offline reload keeps the signed-in vault', async ({ page }) => {
  await waitUntilControlled(page)

  const email = `sw-offline-${Date.now()}@example.com`
  const title = 'Kept across an offline reload'
  await signUp(page, email)
  await add(page, title)
  await waitForPersistedVault(page)

  await page.context().setOffline(true)
  await page.reload()
  await expect
    .poll(async () =>
      page.evaluate(() => navigator.serviceWorker.controller != null),
    )
    .toBe(true)
  await unlock(page)
  await expect(page.getByText(title, { exact: true })).toBeVisible()
})
