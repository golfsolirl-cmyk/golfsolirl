/**
 * Reproduce production /trip-map failures: console + failed network.
 * Usage: node scripts/diagnose-trip-map-prod.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const url = process.env.PROD_URL || 'https://www.golfsolirl.com/trip-map'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

const consoleLogs = []
const failed = []
const responses = []

const browser = await chromium.launch({ headless: true })

for (const vp of [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 }
]) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1
  })
  const page = await context.newPage()

  page.on('console', (msg) => {
    consoleLogs.push({ vp: vp.name, type: msg.type(), text: msg.text() })
  })
  page.on('pageerror', (err) => {
    consoleLogs.push({ vp: vp.name, type: 'pageerror', text: String(err) })
  })
  page.on('requestfailed', (req) => {
    failed.push({
      vp: vp.name,
      url: req.url(),
      failure: req.failure()?.errorText,
      resourceType: req.resourceType()
    })
  })
  page.on('response', async (res) => {
    const u = res.url()
    if (
      /tile|arcgis|carto|leaflet|markercluster|openstreetmap|trip-map/i.test(u) ||
      res.status() >= 400
    ) {
      responses.push({
        vp: vp.name,
        status: res.status(),
        url: u.slice(0, 220)
      })
    }
  })

  await page.goto(url, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForTimeout(2500)
  await page.evaluate(() => document.getElementById('trip-map')?.scrollIntoView({ block: 'start' }))
  await page.waitForTimeout(2500)

  const metrics = await page.evaluate(() => {
    const section = document.getElementById('trip-map')
    const mapEl = section?.querySelector('.leaflet-container')
    const tiles = section?.querySelectorAll('.leaflet-tile')?.length ?? 0
    const markers = section?.querySelectorAll('.leaflet-marker-icon')?.length ?? 0
    const csp = document.querySelector('meta[http-equiv="Content-Security-Policy"]')?.content || null
    return {
      sectionH: section?.getBoundingClientRect().height ?? null,
      mapH: mapEl?.getBoundingClientRect().height ?? null,
      mapW: mapEl?.getBoundingClientRect().width ?? null,
      tiles,
      markers,
      leafletPresent: Boolean(mapEl),
      hasTapOverlay: Boolean(section?.querySelector('[aria-label*="Tap to use"]'))
    }
  })

  const shot = path.join(outDir, `trip-map-prod-broken-${vp.name}.png`)
  await page.screenshot({ path: shot, fullPage: false })
  console.log('metrics', vp.name, JSON.stringify(metrics))
  console.log('wrote', shot)
  await context.close()
}

await browser.close()

const report = { url, consoleLogs, failed, responses: responses.slice(0, 80) }
const reportPath = path.join(outDir, 'trip-map-prod-diagnose.json')
fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
console.log('wrote', reportPath)
console.log('--- console (errors/warnings) ---')
for (const c of consoleLogs.filter((c) => c.type === 'error' || c.type === 'pageerror' || /csp|blocked|refused/i.test(c.text))) {
  console.log(c.type, c.vp, c.text.slice(0, 400))
}
console.log('--- failed requests ---')
for (const f of failed.slice(0, 40)) {
  console.log(f.vp, f.resourceType, f.failure, f.url.slice(0, 180))
}
