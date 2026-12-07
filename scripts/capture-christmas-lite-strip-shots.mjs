/**
 * Owner shots: header + hero (no festive strip); sticky header after scroll.
 */
import { chromium } from 'playwright'
import path from 'node:path'

const base = process.argv[2] ?? 'http://127.0.0.1:4173'
const outDir = '/opt/cursor/artifacts'

const browser = await chromium.launch({ args: ['--no-sandbox'] })
const context = await browser.newContext()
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
    localStorage.setItem(
      'gsol-preferred-first-name-skip-v1',
      JSON.stringify({ skippedAt: new Date().toISOString() })
    )
  } catch {
    /* ignore */
  }
})

const page = await context.newPage()

async function prepHome() {
  await page.goto(`${base}/`, { waitUntil: 'commit', timeout: 60000 })
  await page.waitForTimeout(1500)
  await page.getByRole('button', { name: /^skip$/i }).click({ timeout: 2000 }).catch(() => {})
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(800)
  await page.locator('.ge-navbar').waitFor({ state: 'visible', timeout: 8000 })
}

await page.setViewportSize({ width: 1440, height: 900 })
await prepHome()
await page.screenshot({
  path: path.join(outDir, 'christmas-lite-home-top-1440.png'),
  clip: { x: 0, y: 0, width: 1440, height: 820 }
})

await page.setViewportSize({ width: 412, height: 915 })
await prepHome()
await page.screenshot({
  path: path.join(outDir, 'christmas-lite-home-top-412.png'),
  clip: { x: 0, y: 0, width: 412, height: 780 }
})

await page.evaluate(() => window.scrollTo(0, 600))
await page.waitForTimeout(600)
await page.screenshot({
  path: path.join(outDir, 'christmas-lite-home-sticky-412-scroll600.png'),
  clip: { x: 0, y: 0, width: 412, height: 200 }
})

await browser.close()
console.log('Saved home top shots')