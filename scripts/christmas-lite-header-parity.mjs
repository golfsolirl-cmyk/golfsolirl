/**
 * Compare header geometry: preview vs live production (christmas accents must not offset header).
 */
import { chromium } from 'playwright'

const live = 'https://www.golfsolirl.com'
const preview = process.argv[2] ?? 'http://127.0.0.1:4173'
const widths = [1440, 768, 412]
const scrolls = [0, 600]

function prepScript() {
  return () => {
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
  }
}

async function measure(page, url) {
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForTimeout(2000)
  await page.getByRole('button', { name: /^skip$/i }).click({ timeout: 2500 }).catch(() => {})
  const cookieReject = page.getByRole('button', { name: /reject all/i })
  await cookieReject.click({ timeout: 3000 }).catch(() => {})
  await page.waitForTimeout(500)
  const rows = []
  for (const scroll of scrolls) {
    await page.evaluate((y) => window.scrollTo(0, y), scroll)
    await page.waitForTimeout(450)
    const m = await page.evaluate(() => {
      const nav = document.querySelector('.ge-navbar')
      const strip = document.querySelector('[data-gsol-christmas-lite-strip]')
      if (!nav) return null
      const r = nav.getBoundingClientRect()
      const cs = getComputedStyle(nav)
      return {
        top: Math.round(r.top * 10) / 10,
        height: Math.round(r.height * 10) / 10,
        bottom: Math.round(r.bottom * 10) / 10,
        position: cs.position,
        stripPresent: Boolean(strip)
      }
    })
    if (m) rows.push({ scroll, ...m })
  }
  return rows
}

const browser = await chromium.launch({ args: ['--no-sandbox'] })
const diffs = []

for (const w of widths) {
  for (const [label, url] of [
    ['live', live],
    ['preview', preview]
  ]) {
    const ctx = await browser.newContext({ viewport: { width: w, height: 900 } })
    await ctx.addInitScript(prepScript())
    const page = await ctx.newPage()
    const rows = await measure(page, `${url}/`)
    await ctx.close()
    diffs.push({ w, label, rows })
  }
}

await browser.close()

const report = []
for (const w of widths) {
  const liveRows = diffs.find((d) => d.w === w && d.label === 'live')?.rows ?? []
  const previewRows = diffs.find((d) => d.w === w && d.label === 'preview')?.rows ?? []
  for (const scroll of scrolls) {
    const L = liveRows.find((r) => r.scroll === scroll)
    const P = previewRows.find((r) => r.scroll === scroll)
    if (!L || !P) continue
    const topDelta = Math.abs(P.top - L.top)
    const heightDelta = Math.abs(P.height - L.height)
    const ok = topDelta <= 1 && heightDelta <= 1 && !P.stripPresent && P.top === 0
    report.push({
      w,
      scroll,
      ok,
      topDelta,
      heightDelta,
      live: { top: L.top, height: L.height },
      preview: { top: P.top, height: P.height, stripPresent: P.stripPresent }
    })
  }
}

const failed = report.filter((r) => !r.ok)
console.log(JSON.stringify({ failed: failed.length, report }, null, 2))
process.exit(failed.length ? 1 : 0)