/**
 * Owner review screenshots — cookies dismissed, Christmas strip visible, page top in frame.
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

async function gotoTop(url) {
  await page.goto(url, { waitUntil: 'commit', timeout: 60000 })
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /^skip$/i }).click({ timeout: 2000 }).catch(() => {})
  await page.evaluate(() => window.scrollTo(0, 0))
  await page.waitForTimeout(2200)
}

for (const [w, h, tag] of [
  [1440, 900, '1440'],
  [412, 915, '412']
]) {
  await page.setViewportSize({ width: w, height: h })
  await gotoTop(`${base}/`)
  await page.locator('.ge-navbar').waitFor({ state: 'visible', timeout: 10000 })
  const heroH = tag === '412' ? 720 : 780
  await page.screenshot({
    path: path.join(outDir, `christmas-lite-home-hero-${tag}.png`),
    clip: { x: 0, y: 0, width: w, height: heroH },
    timeout: 15000
  })
  if (tag === '1440') {
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
    await page.waitForTimeout(500)
    await page.locator('footer.bg-gs-dark').first().screenshot({
      path: path.join(outDir, `christmas-lite-home-footer-1440.png`),
      timeout: 15000
    })
  }
}

await page.setViewportSize({ width: 412, height: 915 })
await gotoTop(`${base}/bundles`)
await page.screenshot({ path: path.join(outDir, 'christmas-lite-bundles-412.png'), timeout: 15000 })

await browser.close()
console.log('Saved owner screenshots to', outDir)