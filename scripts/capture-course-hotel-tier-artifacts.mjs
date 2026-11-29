/**
 * Capture /golf-map Accommodation tier matching — desktop + mobile.
 * Expects Vite preview (or dev) already running.
 *
 * Usage: node scripts/capture-course-hotel-tier-artifacts.mjs [baseUrl]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE = process.argv[2] || 'http://127.0.0.1:4173'
const artifacts = '/opt/cursor/artifacts'
fs.mkdirSync(artifacts, { recursive: true })

async function dismissCookies(page) {
  const reject = page.getByRole('button', { name: /reject all|essential only|accept/i })
  if (await reject.count()) {
    await reject.first().click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(250)
  }
}

async function dismissCaptainPrompt(page) {
  const skip = page.getByRole('button', { name: /^Skip$/i })
  if (await skip.count()) {
    await skip.first().click({ timeout: 4000 }).catch(() => {})
    await page.waitForTimeout(300)
  }
  // Also try closing via dialog × if still present
  const dialog = page.getByRole('dialog').filter({ hasText: /first name|Captain/i })
  if (await dialog.count()) {
    await dialog.getByRole('button', { name: /close|skip|dismiss/i }).first().click({ timeout: 2000 }).catch(() => {})
    await page.keyboard.press('Escape').catch(() => {})
    await page.waitForTimeout(200)
  }
}

async function selectCourseAndOpenAccommodation(page) {
  await page.goto(`${BASE}/golf-map`, { waitUntil: 'networkidle', timeout: 90000 })
  await dismissCookies(page)
  await dismissCaptainPrompt(page)

  // Prefer list pane so course cards are clickable
  const listTab = page.getByRole('tab', { name: /^List$/i })
  if (await listTab.count()) {
    await listTab.first().click().catch(() => {})
    await page.waitForTimeout(400)
  }

  // Premium course → more 4★ matches nearby (clearer demo than Value→single 3★ far west)
  const courseBtn = page.getByRole('button', { name: /Chaparral Golf Club|Real Club Las Brisas|La Cala Golf Resort/i }).first()
  await courseBtn.waitFor({ state: 'visible', timeout: 20000 })
  await courseBtn.click()
  await page.waitForTimeout(700)
  await dismissCaptainPrompt(page)

  // Course selected sheet — open Accommodation tab
  const accomTab = page.getByRole('tab', { name: /^Accommodation$/i }).first()
  await accomTab.waitFor({ state: 'visible', timeout: 15000 })
  await accomTab.click()
  await page.waitForTimeout(1000)
  await dismissCaptainPrompt(page)

  // On mobile, show map + sheet together so pins are visible in screenshots
  const mapTab = page.getByRole('tab', { name: /^Map$/i })
  if (await mapTab.count()) {
    await mapTab.first().click().catch(() => {})
    await page.waitForTimeout(700)
  }

  // Activate map so the tap overlay does not cover pins
  const tap = page.getByRole('button', { name: /Tap to use the map/i })
  if (await tap.count()) {
    await tap.first().click({ force: true }).catch(() => {})
    await page.waitForTimeout(400)
  }
}

async function captureViewport(browser, label, viewport) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: viewport.width < 500 ? 2 : 1
  })
  const page = await context.newPage()
  await selectCourseAndOpenAccommodation(page)

  // Full page section shot
  const section = page.locator('#golf-sol-course-corridor, [aria-label="Costa del Sol golf map"]').first()
  await section.waitFor({ state: 'visible', timeout: 15000 }).catch(() => {})

  const fullPath = path.join(artifacts, `${label}-full.png`)
  await page.screenshot({ path: fullPath, fullPage: false })

  // Bottom sheet with hotel list
  const sheet = page.getByRole('dialog').first()
  if (await sheet.count()) {
    await sheet.screenshot({ path: path.join(artifacts, `${label}-sheet.png`) })
  }

  // Tap first hotel if present
  const hotelRow = sheet.getByRole('button').filter({ hasText: /★|km/i }).first()
  if (await hotelRow.count()) {
    await hotelRow.click().catch(() => {})
    await page.waitForTimeout(400)
    await page.screenshot({ path: path.join(artifacts, `${label}-hotel-selected.png`), fullPage: false })
  }

  await context.close()
  return fullPath
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  try {
    await captureViewport(browser, 'golf-map-accommodation-desktop', { width: 1280, height: 900 })
    await captureViewport(browser, 'golf-map-accommodation-mobile', { width: 390, height: 844 })
    console.log('Wrote artifacts to', artifacts)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
