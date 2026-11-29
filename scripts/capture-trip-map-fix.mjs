/**
 * Capture fixed trip-map evidence under production-like CSP.
 * Usage: PREVIEW_URL=http://127.0.0.1:4180 node scripts/capture-trip-map-fix.mjs
 */
import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4180'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

const consoleErrors = []
const failedTiles = []

async function seedConsent(context) {
  await context.addInitScript(() => {
    const record = {
      necessary: true,
      analytics: false,
      marketing: false,
      version: 2,
      decidedAt: new Date().toISOString(),
      choice: 'reject'
    }
    try {
      localStorage.setItem('gsol-cookie-consent', JSON.stringify(record))
    } catch {}
  })
}

async function openMap(page) {
  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text())
  })
  page.on('requestfailed', (req) => {
    if (/tile|arcgis|carto|openstreetmap/i.test(req.url())) {
      failedTiles.push({ url: req.url(), err: req.failure()?.errorText })
    }
  })
  await page.goto(`${base}/trip-map`, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForSelector('#trip-map .leaflet-container', { timeout: 60000 })
  await page.locator('.gsol-trip-map-stage').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1800)
  const tap = page.getByRole('button', { name: /tap to use the trip map/i })
  if (await tap.count()) {
    await tap.first().click({ force: true }).catch(() => {})
    await page.waitForTimeout(400)
  }
  const metrics = await page.evaluate(() => {
    const stage = document.querySelector('.gsol-trip-map-stage')
    const tiles = [...document.querySelectorAll('#trip-map img.leaflet-tile, #trip-map .leaflet-tile')].filter(
      (el) => el.getAttribute('src') && !el.getAttribute('src').includes('/0/0/0')
    ).length
    const markers = document.querySelectorAll('#trip-map .leaflet-marker-icon').length
    const r = stage?.getBoundingClientRect()
    return { tiles, markers, h: r?.height ?? 0, w: r?.width ?? 0 }
  })
  return metrics
}

const browser = await chromium.launch({ headless: true })

// Desktop default
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await seedConsent(context)
  const page = await context.newPage()
  const metrics = await openMap(page)
  console.log('desktop metrics', metrics)
  await page.screenshot({ path: path.join(outDir, 'trip-map-fix-default-desktop.png'), fullPage: false })
  console.log('wrote default-desktop')

  const card = page.locator('aside [id^="trip-map-card-"]').filter({ hasText: 'Los Naranjos' }).first()
  if (await card.count()) await card.click()
  else await page.locator('aside [id^="trip-map-card-"]').first().click({ force: true })
  await page.waitForTimeout(1400)
  await page.screenshot({ path: path.join(outDir, 'trip-map-fix-selected-desktop.png'), fullPage: false })
  console.log('wrote selected-desktop')
  await context.close()
}

// Mobile
{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await seedConsent(context)
  const page = await context.newPage()
  const metrics = await openMap(page)
  console.log('mobile metrics', metrics)
  await page.screenshot({ path: path.join(outDir, 'trip-map-fix-default-mobile.png'), fullPage: false })
  console.log('wrote default-mobile')

  await page.getByRole('button', { name: /browse \d+ places/i }).click({ force: true })
  await page.waitForSelector('#trip-map-mobile-sheet', { timeout: 10000 })
  await page.waitForTimeout(700)
  await page.screenshot({ path: path.join(outDir, 'trip-map-fix-sheet-mobile.png'), fullPage: false })
  console.log('wrote sheet-mobile')
  await context.close()
}

// Golf map sanity under CSP
{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await seedConsent(context)
  const page = await context.newPage()
  const tileFails = []
  page.on('requestfailed', (req) => {
    if (/tile|carto|arcgis|openstreetmap/i.test(req.url())) tileFails.push(req.url())
  })
  await page.goto(`${base}/golf-map`, { waitUntil: 'networkidle', timeout: 90000 })
  await page.evaluate(() => {
    document.querySelector('.leaflet-container')?.scrollIntoView({ block: 'center' })
  })
  await page.waitForTimeout(2200)
  await page.waitForTimeout(800)
  await page.evaluate(() => {
    window.dispatchEvent(new Event('resize'))
  })
  await page.waitForTimeout(1200)
  const m = await page.evaluate(() => ({
    tiles: [...document.querySelectorAll('.leaflet-tile')].filter((el) => {
      const src = el.getAttribute('src') || ''
      return src.includes('arcgisonline') || src.includes('openstreetmap') || src.includes('cartocdn')
    }).length,
    h: document.querySelector('.leaflet-container')?.getBoundingClientRect().height ?? 0
  }))
  await page.screenshot({ path: path.join(outDir, 'golf-map-fix-desktop.png'), fullPage: false })
  console.log('golf-map metrics', m, 'tileFails', tileFails.length, tileFails.slice(0, 4))
  await context.close()
}

await browser.close()

const osmBlocked = consoleErrors.filter((t) => /openstreetmap|Loading the image.*tile/i.test(t) && /Content Security Policy/i.test(t))
const esriBlocked = consoleErrors.filter((t) => /arcgisonline/i.test(t) && /Content Security Policy/i.test(t))
fs.writeFileSync(
  path.join(outDir, 'trip-map-fix-verify.json'),
  JSON.stringify(
    {
      base,
      failedTiles: failedTiles.slice(0, 20),
      osmCspErrors: osmBlocked.length,
      esriCspErrors: esriBlocked.length,
      sampleErrors: consoleErrors.filter((t) => /CSP|tile|leaflet/i.test(t)).slice(0, 10)
    },
    null,
    2
  )
)
console.log('failedTiles', failedTiles.length)
console.log('osmCspErrors', osmBlocked.length)
console.log('done')
