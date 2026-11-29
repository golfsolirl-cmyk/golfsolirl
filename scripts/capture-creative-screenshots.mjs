/**
 * One-off Playwright capture for creative-features PR evidence.
 * Usage: node scripts/capture-creative-screenshots.mjs
 */
import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

const pages = [
  { name: 'homepage', path: '/' },
  { name: 'trip-map', path: '/trip-map' },
  { name: 'compare', path: '/compare' },
  { name: 'society-organisers', path: '/society-organisers' },
  { name: 'trip-stories', path: '/trip-stories' },
  { name: 'transport', path: '/services/transport' },
  { name: 'airport-transfers', path: '/airport-transfers' },
  { name: 'golf-courses', path: '/golf-courses' },
  { name: 'course-valderrama', path: '/golf-courses/valderrama' },
  { name: 'accommodation', path: '/accommodation' }
]

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 }
]

const browser = await chromium.launch({ headless: true })

for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1
  })
  const page = await context.newPage()
  for (const entry of pages) {
    const url = `${base}${entry.path}`
    await page.goto(url, { waitUntil: 'networkidle', timeout: 60000 })
    await page.waitForTimeout(600)
    const file = path.join(outDir, `creative-${entry.name}-${vp.name}.png`)
    await page.screenshot({ path: file, fullPage: false })
    console.log('wrote', file)
  }
  await context.close()
}

await browser.close()
console.log('done')
