/**
 * Capture signed-in client dashboard screenshots via the DEV fixture route.
 * Usage: node scripts/capture-signed-in-dashboard-screenshots.mjs
 * Requires: npm run dev on http://127.0.0.1:5173
 */
import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

const sections = [
  {
    name: 'overview',
    section: 'home',
    scrollTo: '#price-offers',
    assert: /Accept this price/i
  },
  {
    name: 'my-trip',
    section: 'trip',
    scrollTo: '#client-trip-journey-heading',
    assert: /Your trip on the map|Day \d+ of/i
  },
  {
    name: 'payments',
    section: 'payments',
    scrollTo: '#price-offers',
    assert: /Accept this price|Refunded|Cancelled because/i
  },
  {
    name: 'requests',
    section: 'messages',
    scrollTo: null,
    assert: /Ask Golf Sol|Transfers|Golf Courses|Write a message|Open conversation/i
  }
]

const viewports = [
  { name: 'desktop', width: 1440, height: 900 },
  { name: 'mobile', width: 390, height: 844 }
]

const preparePage = async (page) => {
  await page.addInitScript(() => {
    try {
      localStorage.setItem('gsol-preferred-first-name-v1', 'Aoife')
      localStorage.setItem(
        'gsol-preferred-first-name-skip-v1',
        JSON.stringify({ skippedAt: new Date().toISOString() })
      )
      localStorage.setItem('gsol-cookie-consent', JSON.stringify({ necessary: true, analytics: false }))
    } catch {
      /* ignore */
    }
  })
}

const dismissOverlays = async (page) => {
  try {
    const skip = page.getByRole('button', { name: /^skip$/i }).first()
    if (await skip.isVisible({ timeout: 800 }).catch(() => false)) {
      await skip.click({ timeout: 2000 }).catch(() => {})
    }
  } catch {
    /* ignore */
  }
  try {
    const close = page.getByRole('button', { name: /close|dismiss/i }).first()
    if (await close.isVisible({ timeout: 400 }).catch(() => false)) {
      await close.click({ timeout: 1500 }).catch(() => {})
    }
  } catch {
    /* ignore */
  }
  await page.evaluate(() => {
    document
      .querySelectorAll('.gsol-cookie-banner, [class*="cookie"], [aria-label*="cookie" i]')
      .forEach((el) => {
        if (el instanceof HTMLElement) el.style.display = 'none'
      })
  }).catch(() => {})
}

const browser = await chromium.launch({ headless: true })
const log = []

for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1
  })
  const page = await context.newPage()
  await preparePage(page)

  for (const entry of sections) {
    const url = `${base}/dev/client-dashboard-fixture?gsol_section=${entry.section}`
    const started = Date.now()
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissOverlays(page)
    await page.waitForTimeout(700)

    const onLogin = await page.locator('#portal-email').isVisible().catch(() => false)
    if (onLogin) {
      throw new Error(`Fixture redirected to login for ${entry.name} @ ${vp.name}: ${url}`)
    }

    const fullPageLoader = await page.getByText('Loading your trip').isVisible().catch(() => false)
    const loadingDashboard = await page.getByText('Loading your dashboard…').isVisible().catch(() => false)

    if (entry.scrollTo) {
      await page.evaluate((sel) => {
        const el = document.querySelector(sel)
        if (el) {
          el.scrollIntoView({ block: 'start', behavior: 'instant' })
          return
        }
        // Fallback: scroll main content
        const main = document.querySelector('main') || document.body
        main.scrollBy(0, 420)
      }, entry.scrollTo)
      await page.waitForTimeout(entry.section === 'trip' ? 1800 : 500)
    } else if (entry.section === 'messages') {
      // Ensure request threads are expanded
      const writeBtn = page.getByRole('button', { name: /write a message|hide messages/i }).first()
      if (await writeBtn.isVisible().catch(() => false)) {
        const label = await writeBtn.textContent()
        if (label && /write a message/i.test(label)) {
          await writeBtn.click().catch(() => {})
          await page.waitForTimeout(400)
        }
      }
      await page.evaluate(() => {
        const h = [...document.querySelectorAll('h2')].find((el) => /Ask Golf Sol/i.test(el.textContent || ''))
        h?.scrollIntoView({ block: 'start', behavior: 'instant' })
      })
      await page.waitForTimeout(400)
    }

    const bodyText = await page.locator('body').innerText()
    const assertOk = entry.assert.test(bodyText)
    if (!assertOk) {
      log.push(`WARN: assert missed for ${entry.name}-${vp.name}`)
    }

    // For payments, take a taller crop that includes Accept + Cancelled/Refunded
    if (entry.section === 'payments') {
      await page.evaluate(() => {
        const offer = document.querySelector('#price-offers')
        offer?.scrollIntoView({ block: 'start', behavior: 'instant' })
      })
      await page.waitForTimeout(300)
    }

    const file = path.join(outDir, `signed-in-dashboard-${entry.name}-${vp.name}.png`)
    await page.screenshot({ path: file, fullPage: false })
    log.push(
      `wrote ${file} (${Date.now() - started}ms) loader=${fullPageLoader} loadingDash=${loadingDashboard} assertOk=${assertOk}`
    )
    console.log(log[log.length - 1])

    // Extra payments crop showing Accept + Refunded
    if (entry.section === 'payments') {
      await page.evaluate(() => {
        document.querySelector('#price-offers')?.scrollIntoView({ block: 'start', behavior: 'instant' })
      })
      await page.waitForTimeout(300)
      const file2 = path.join(outDir, `signed-in-dashboard-payments-detail-${vp.name}.png`)
      await page.screenshot({ path: file2, fullPage: false })
      console.log('wrote', file2)

      await page.evaluate(() => {
        const cancelled = [...document.querySelectorAll('[aria-label="Cancelled bookings"] li, li, p')].find((el) =>
          /Cancelled because it was not paid/i.test(el.textContent || '')
        )
        cancelled?.scrollIntoView({ block: 'center', behavior: 'instant' })
      })
      await page.waitForTimeout(300)
      const file3 = path.join(outDir, `signed-in-dashboard-payments-cancelled-${vp.name}.png`)
      await page.screenshot({ path: file3, fullPage: false })
      console.log('wrote', file3)
    }

    // Extra trip crop focused on the map
    if (entry.section === 'trip') {
      await page.evaluate(() => {
        document.querySelector('.ib-journey-map, .leaflet-container')?.scrollIntoView({
          block: 'center',
          behavior: 'instant'
        })
      })
      await page.waitForTimeout(600)
      const file2 = path.join(outDir, `signed-in-dashboard-my-trip-map-${vp.name}.png`)
      await page.screenshot({ path: file2, fullPage: false })
      console.log('wrote', file2)
    }
  }

  await context.close()
}

for (const vp of viewports) {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1
  })
  const page = await context.newPage()
  await preparePage(page)
  await page.goto(`${base}/portal`, { waitUntil: 'domcontentloaded', timeout: 60000 })
  await dismissOverlays(page)
  await page.waitForSelector('#portal-email', { timeout: 15000 })
  const file = path.join(outDir, `after-portal-login-${vp.name}.png`)
  await page.screenshot({ path: file, fullPage: false })
  console.log('wrote', file)
  await context.close()
}

await browser.close()
fs.writeFileSync(path.join(outDir, 'signed-in-dashboard-screenshot-run.log'), `${log.join('\n')}\n`)
console.log('done')
