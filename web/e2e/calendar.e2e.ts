// Calendar overlay (PLAN.md §8.3): a local .ics file shows on Today.

import { expect, test } from '@playwright/test'
import { openAccount, signUp } from './helpers'

function todayStamp(): string {
  const d = new Date()
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}${m}${day}`
}

test('a local .ics event appears on Today', async ({ page }) => {
  const email = `e2e-cal-${Date.now()}@example.com`
  const title = 'Dentist appointment'
  await signUp(page, email)

  const account = await openAccount(page)
  const ics = `BEGIN:VCALENDAR
VERSION:2.0
BEGIN:VEVENT
UID:e2e-cal@example.com
DTSTART;VALUE=DATE:${todayStamp()}
SUMMARY:${title}
END:VEVENT
END:VCALENDAR
`
  await account.locator('input[accept=".ics,text/calendar"]').setInputFiles({
    name: 'today.ics',
    mimeType: 'text/calendar',
    buffer: Buffer.from(ics),
  })
  await expect(
    account.getByText('Showing 1 event on Today and Scheduled.'),
  ).toBeVisible()

  await page.keyboard.press('Escape')
  await page.getByRole('link', { name: 'Today' }).click()
  await expect(page.getByText(title, { exact: true })).toBeVisible()
  await expect(page.getByText('all day')).toBeVisible()
})
