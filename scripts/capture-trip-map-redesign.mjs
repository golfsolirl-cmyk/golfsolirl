/**
 * Capture trip-map redesign evidence: default, selected pin, mobile sheet.
 * Usage: PREVIEW_URL=http://127.0.0.1:4173 node scripts/capture-trip-map-redesign.mjs
 */
import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

async function dismissCookies(page) {
  const accept = page.getByRole('button', { name: /accept all|reject all/i })
  if (await accept.count()) {
    await accept.first().click({ force: true }).catch(() => {})
    await page.waitForTimeout(400)
  }
}

async function openTripMap(page) {
  await page.goto(`${base}/trip-map`, { waitUntil: 'networkidle', timeout: 90000 })
  await dismissCookies(page)
  await page.waitForSelector('#trip-map', { timeout: 60000 })
  // Jump to section; scroll-mt keeps title/filters below sticky nav
  await page.evaluate(() => {
    document.getElementById('trip-map')?.scrollIntoView({ block: 'start' })
  })
  // Do not click “tap to use” here — force-clicks can select a pin underneath.
  await page.waitForTimeout(2200)
  // Clear any stray selection
  const close = page.locator('#trip-map button[aria-label="Close"]')
  if (await close.count()) await close.first().click({ force: true }).catch(() => {})
  await page.waitForTimeout(300)
}

const browser = await chromium.launch({ headless: true })

// —— Desktop ——
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await openTripMap(page)
  await page.screenshot({
    path: path.join(outDir, 'creative-trip-map-redesign-default-desktop.png'),
    fullPage: false
  })
  console.log('wrote default-desktop')

  const card = page.locator('aside [id^="trip-map-card-"]').filter({ hasText: 'Los Naranjos' }).first()
  if (await card.count()) await card.click()
  else await page.locator('aside [id^="trip-map-card-"]').first().click()
  await page.waitForTimeout(1400)
  await page.locator('#trip-map [aria-label="Show on map"]').scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({
    path: path.join(outDir, 'creative-trip-map-redesign-selected-desktop.png'),
    fullPage: false
  })
  console.log('wrote selected-desktop')
  await context.close()
}

// —— Mobile ——
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await openTripMap(page)
  await page.screenshot({
    path: path.join(outDir, 'creative-trip-map-redesign-default-mobile.png'),
    fullPage: false
  })
  console.log('wrote default-mobile')

  const browse = page.getByRole('button', { name: /browse \d+ places|hide places/i }).first()
  await browse.click({ force: true })
  await page.waitForSelector('#trip-map-mobile-sheet', { timeout: 10000 })
  await page.waitForTimeout(700)
  await page.screenshot({
    path: path.join(outDir, 'creative-trip-map-redesign-sheet-mobile.png'),
    fullPage: false
  })
  console.log('wrote sheet-mobile')

  const sheetCard = page.locator('#trip-map-mobile-sheet [id^="trip-map-card-"]').first()
  await sheetCard.click()
  // Selecting a place auto-closes the sheet so the detail card is fully visible
  await page.waitForTimeout(1400)
  await page.screenshot({
    path: path.join(outDir, 'creative-trip-map-redesign-selected-mobile.png'),
    fullPage: false
  })
  console.log('wrote selected-mobile')
  await context.close()
}

await browser.close()
console.log('done')
