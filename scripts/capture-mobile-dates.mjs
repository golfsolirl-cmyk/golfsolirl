import { chromium } from 'playwright'
import path from 'node:path'

const OUT = '/opt/cursor/artifacts'
const browser = await chromium.launch({ headless: true })
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  deviceScaleFactor: 2,
  isMobile: true,
  hasTouch: true
})
const page = await context.newPage()
await page.addInitScript(() => {
  const record = {
    necessary: true,
    analytics: false,
    marketing: false,
    version: 2,
    decidedAt: new Date().toISOString(),
    choice: 'reject'
  }
  localStorage.setItem('gsol-cookie-consent', JSON.stringify(record))
  document.cookie = `gsol_consent=${encodeURIComponent(JSON.stringify(record))};path=/`
})
await page.goto('http://127.0.0.1:4173/quote', { waitUntil: 'domcontentloaded' })
await page.waitForSelector('text=Tee-off week start', { timeout: 45000 })
await page.waitForTimeout(500)
await page.addStyleTag({
  content:
    '.gsol-cookie-banner,[role=dialog],[class*="CaptainFieldHint"],[class*="captain-field"],.fixed.z-50{display:none!important}'
})
const from = page.locator('input[type=date]').nth(0)
const to = page.locator('input[type=date]').nth(1)
await to.fill('2026-11-30', { force: true })
await from.fill('2026-12-08', { force: true })
await page.waitForTimeout(800)
const clip = await page.evaluate(() => {
  const inputs = [...document.querySelectorAll('input[type=date]')]
  const labels = inputs.map((i) => i.closest('label') || i)
  const hint = [...document.querySelectorAll('p')].find((p) =>
    /updated the homeward/i.test(p.textContent || '')
  )
  const rects = [...labels, hint].filter(Boolean).map((el) => el.getBoundingClientRect())
  const left = Math.min(...rects.map((r) => r.left)) - 12
  const top = Math.min(...rects.map((r) => r.top)) - 20
  const right = Math.max(...rects.map((r) => r.right)) + 12
  const bottom = Math.max(...rects.map((r) => r.bottom)) + 12
  return {
    x: Math.max(0, left),
    y: Math.max(0, top),
    width: Math.min(window.innerWidth - 8, right - left),
    height: bottom - top
  }
})
await page.screenshot({ path: path.join(OUT, 'date-validation-mobile-dates.png'), clip })
await page.locator('#quote-form').screenshot({ path: path.join(OUT, 'date-validation-mobile.png') })
console.log(
  'mobile ok',
  clip,
  await page.getByText(/We updated the homeward date/i).isVisible()
)
await browser.close()
