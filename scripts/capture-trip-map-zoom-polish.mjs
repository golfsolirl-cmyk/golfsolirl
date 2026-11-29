/**
 * Capture trip-map zoom-control polish screenshots.
 * Usage: PREVIEW_URL=http://127.0.0.1:4173 node scripts/capture-trip-map-zoom-polish.mjs
 */
import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

async function seedConsent(context) {
  await context.addInitScript(() => {
    try {
      localStorage.setItem(
        'gsol-cookie-consent',
        JSON.stringify({
          necessary: true,
          analytics: false,
          marketing: false,
          version: 2,
          decidedAt: new Date().toISOString(),
          choice: 'reject'
        })
      )
    } catch {}
  })
}

async function openMap(page) {
  await page.goto(`${base}/trip-map`, { waitUntil: 'networkidle', timeout: 90000 })
  await page.waitForSelector('.gsol-trip-map-stage .leaflet-container', { timeout: 60000 })
  await page.locator('.gsol-trip-map-stage').scrollIntoViewIfNeeded()
  await page.waitForTimeout(1600)
  const tap = page.getByRole('button', { name: /tap to use the trip map/i })
  if (await tap.count()) {
    await tap.first().click({ force: true }).catch(() => {})
    await page.waitForTimeout(400)
  }
}

const browser = await chromium.launch({ headless: true })

{
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } })
  await seedConsent(context)
  const page = await context.newPage()
  await openMap(page)
  const layout = await page.evaluate(() => {
    const zoom = document.querySelector('.gsol-trip-map-stage .leaflet-control-zoom')
    const hide = [...document.querySelectorAll('button')].find((b) => /hide list|show list/i.test(b.textContent || ''))
    const full = [...document.querySelectorAll('button')].find((b) => /full screen/i.test(b.textContent || ''))
    const zr = zoom?.getBoundingClientRect()
    const hr = hide?.getBoundingClientRect()
    const fr = full?.getBoundingClientRect()
    const overlap = (a, b) =>
      a && b ? !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom) : null
    return {
      zoom: zr ? { top: Math.round(zr.top), left: Math.round(zr.left), bottom: Math.round(zr.bottom) } : null,
      hide: hr ? { top: Math.round(hr.top), left: Math.round(hr.left), right: Math.round(hr.right) } : null,
      full: fr ? { top: Math.round(fr.top), left: Math.round(fr.left), bottom: Math.round(fr.bottom) } : null,
      zoomHideOverlap: overlap(zr, hr),
      zoomFullOverlap: overlap(zr, fr)
    }
  })
  console.log('desktop layout', JSON.stringify(layout))
  await page.screenshot({ path: path.join(outDir, 'trip-map-zoom-polish-desktop.png'), fullPage: false })
  console.log('wrote desktop')
  await context.close()
}

{
  const context = await browser.newContext({ viewport: { width: 390, height: 844 } })
  await seedConsent(context)
  const page = await context.newPage()
  await openMap(page)
  const layout = await page.evaluate(() => {
    const zoom = document.querySelector('.gsol-trip-map-stage .leaflet-control-zoom')
    const browse = [...document.querySelectorAll('button')].find((b) => /browse \d+ places|hide places/i.test(b.textContent || ''))
    const full = [...document.querySelectorAll('button')].find((b) => /full screen/i.test(b.textContent || ''))
    const zr = zoom?.getBoundingClientRect()
    const br = browse?.getBoundingClientRect()
    const fr = full?.getBoundingClientRect()
    const overlap = (a, b) =>
      a && b ? !(a.right < b.left || a.left > b.right || a.bottom < b.top || a.top > b.bottom) : null
    return {
      zoom: zr ? { top: Math.round(zr.top), left: Math.round(zr.left), bottom: Math.round(zr.bottom) } : null,
      browse: br ? { top: Math.round(br.top), left: Math.round(br.left) } : null,
      full: fr ? { top: Math.round(fr.top), bottom: Math.round(fr.bottom) } : null,
      zoomBrowseOverlap: overlap(zr, br),
      zoomFullOverlap: overlap(zr, fr)
    }
  })
  console.log('mobile layout', JSON.stringify(layout))
  await page.screenshot({ path: path.join(outDir, 'trip-map-zoom-polish-mobile.png'), fullPage: false })
  console.log('wrote mobile')
  await context.close()
}

await browser.close()
console.log('done')
