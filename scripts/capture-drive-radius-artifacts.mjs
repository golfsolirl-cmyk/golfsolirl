/**
 * Capture golf-map Accommodation (course→hotels) and Courses (hotel→courses)
 * with ~45 min drive pairing — desktop + mobile.
 *
 * Usage: node scripts/capture-drive-radius-artifacts.mjs [baseUrl]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE = process.argv[2] || 'http://127.0.0.1:4173'
const artifacts = '/opt/cursor/artifacts'
fs.mkdirSync(artifacts, { recursive: true })

async function dismiss(page) {
  for (const name of [/reject all/i, /^Skip$/i]) {
    const b = page.getByRole('button', { name })
    if (await b.count()) await b.first().click({ timeout: 3000 }).catch(() => {})
  }
  await page.waitForTimeout(250)
}

async function openGolfMap(page) {
  await page.goto(`${BASE}/golf-map`, { waitUntil: 'networkidle', timeout: 90000 })
  await dismiss(page)
}

async function captureAccommodation(browser, label, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 500 ? 2 : 1 })
  const page = await context.newPage()
  await openGolfMap(page)
  const listTab = page.getByRole('tab', { name: /^List$/i })
  if (await listTab.count()) await listTab.first().click().catch(() => {})
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: /Chaparral Golf Club/i }).first().click()
  await page.waitForTimeout(700)
  await dismiss(page)
  await page.getByRole('tab', { name: /^Accommodation$/i }).first().click()
  await page.waitForTimeout(900)
  await dismiss(page)
  const sheet = page.getByRole('dialog').first()
  await sheet.screenshot({ path: path.join(artifacts, `${label}-accommodation-sheet.png`) })
  await page.screenshot({ path: path.join(artifacts, `${label}-accommodation-full.png`), fullPage: false })
  await context.close()
}

async function captureCoursesFromHotel(browser, label, viewport) {
  const context = await browser.newContext({ viewport, deviceScaleFactor: viewport.width < 500 ? 2 : 1 })
  const page = await context.newPage()
  await openGolfMap(page)
  const listTab = page.getByRole('tab', { name: /^List$/i })
  if (await listTab.count()) await listTab.first().click().catch(() => {})
  await page.waitForTimeout(400)
  await page.getByRole('button', { name: /Chaparral Golf Club/i }).first().click()
  await page.waitForTimeout(700)
  await dismiss(page)
  await page.getByRole('tab', { name: /^Accommodation$/i }).first().click()
  await page.waitForTimeout(800)
  await dismiss(page)
  // DOM click — fixed bottom sheet + FAB make Playwright's hit-target checks fail
  const selected = await page.evaluate(() => {
    const dialog = document.querySelector('[role="dialog"]')
    if (!dialog) return false
    const btn = [...dialog.querySelectorAll('button')].find((b) =>
      /Hotel Angela/i.test(b.textContent || '')
    )
    if (!btn) return false
    btn.click()
    return true
  })
  if (!selected) throw new Error('Hotel Angela button not found in dialog')
  // selectHotel() auto-switches to the Courses tab
  await page.waitForTimeout(900)
  await dismiss(page)
  await page
    .getByRole('dialog')
    .getByRole('tab', { name: /^Courses$/i })
    .first()
    .waitFor({ state: 'attached', timeout: 10000 })
  await page.waitForTimeout(400)
  const sheet = page.getByRole('dialog').first()
  await sheet.screenshot({ path: path.join(artifacts, `${label}-courses-sheet.png`) })
  await page.screenshot({ path: path.join(artifacts, `${label}-courses-full.png`), fullPage: false })
  await context.close()
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  try {
    await captureAccommodation(browser, 'drive-radius-desktop', { width: 1280, height: 900 })
    await captureCoursesFromHotel(browser, 'drive-radius-desktop', { width: 1280, height: 900 })
    await captureAccommodation(browser, 'drive-radius-mobile', { width: 390, height: 844 })
    await captureCoursesFromHotel(browser, 'drive-radius-mobile', { width: 390, height: 844 })
    console.log('Wrote drive-radius artifacts to', artifacts)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
