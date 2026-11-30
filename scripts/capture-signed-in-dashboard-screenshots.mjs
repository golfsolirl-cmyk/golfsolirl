/**
 * Capture signed-in client + admin dashboard screenshots via DEV fixtures.
 * Also verifies /auth/callback has no interstitial copy.
 * Usage: node scripts/capture-signed-in-dashboard-screenshots.mjs
 * Requires: npm run dev on http://127.0.0.1:5173
 *
 * Uses a fresh browser context per capture to avoid SPA/deploy-reload hangs
 * when hopping between /dev fixtures.
 */
import { chromium } from 'playwright'
import path from 'node:path'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const outDir = '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

const clientSections = [
  {
    name: 'overview',
    section: 'home',
    scrollTo: null,
    assert: /Overview|Accept this price|Your trip desk/i
  },
  {
    name: 'my-trip',
    section: 'trip',
    scrollTo: '#client-trip-journey-heading',
    assert: /Your trip on the map|Day \d+ of|My trip/i
  },
  {
    name: 'payments',
    section: 'payments',
    scrollTo: '#price-offers',
    assert: /Accept this price|Refunded|Cancelled because|How to pay|Monzo/i
  },
  {
    name: 'requests',
    section: 'messages',
    scrollTo: null,
    assert: /Ask Golf Sol|Transfers|Golf Courses|Write a message|Open conversation|Requests/i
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

const withPage = async (browser, vp, fn) => {
  const context = await browser.newContext({
    viewport: { width: vp.width, height: vp.height },
    deviceScaleFactor: 1
  })
  const page = await context.newPage()
  await preparePage(page)
  try {
    return await fn(page)
  } finally {
    await context.close()
  }
}

const browser = await chromium.launch({ headless: true })
const log = []

for (const vp of viewports) {
  // Client parity overview
  await withPage(browser, vp, async (page) => {
    const url = `${base}/dev/client-dashboard-fixture?gsol_section=home`
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissOverlays(page)
    await page.getByText('Your trip desk').first().waitFor({ timeout: 20000 })
    await page.waitForTimeout(500)
    const onLogin = await page.locator('#portal-email').isVisible().catch(() => false)
    if (onLogin) throw new Error(`Client fixture redirected to login @ ${vp.name}`)
    const file = path.join(outDir, `client-portal-parity-${vp.name}.png`)
    await page.screenshot({ path: file, fullPage: false })
    log.push(`wrote ${file}`)
    console.log(log[log.length - 1])
  })

  // Admin parity (separate context)
  await withPage(browser, vp, async (page) => {
    const url = `${base}/dev/admin-dashboard-fixture?gsol_section=forms`
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
    await dismissOverlays(page)
    await page.getByText('Admin portal').first().waitFor({ timeout: 20000 })
    await page.waitForTimeout(500)
    const file = path.join(outDir, `admin-portal-parity-${vp.name}.png`)
    await page.screenshot({ path: file, fullPage: false })
    log.push(`wrote ${file}`)
    console.log(log[log.length - 1])
  })

  for (const entry of clientSections) {
    await withPage(browser, vp, async (page) => {
      const url = `${base}/dev/client-dashboard-fixture?gsol_section=${entry.section}`
      const started = Date.now()
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 90000 })
      await dismissOverlays(page)
      await page.getByText('Your trip desk').first().waitFor({ timeout: 20000 })
      await page.waitForTimeout(400)

      if (entry.scrollTo) {
        await page.evaluate((sel) => {
          const el = document.querySelector(sel)
          if (el) {
            el.scrollIntoView({ block: 'start', behavior: 'instant' })
            return
          }
          const main = document.querySelector('main') || document.body
          main.scrollBy(0, 420)
        }, entry.scrollTo)
        await page.waitForTimeout(entry.section === 'trip' ? 1800 : 500)
      } else if (entry.section === 'messages') {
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
      if (!assertOk) log.push(`WARN: assert missed for ${entry.name}-${vp.name}`)

      const file = path.join(outDir, `signed-in-dashboard-${entry.name}-${vp.name}.png`)
      await page.screenshot({ path: file, fullPage: false })
      log.push(`wrote ${file} (${Date.now() - started}ms) assertOk=${assertOk}`)
      console.log(log[log.length - 1])
    })
  }

  // Auth callback silent shell (block fonts + hard redirects so we can assert no interstitial)
  await withPage(browser, vp, async (page) => {
    await page.route('**/*', (route) => {
      const u = route.request().url()
      if (u.includes('fonts.bunny.net') || u.includes('.woff')) return route.abort()
      return route.continue()
    })
    await page.addInitScript(() => {
      try {
        const noop = () => {}
        Object.defineProperty(window, 'location', {
          configurable: true,
          value: new Proxy(window.location, {
            set(target, prop, value) {
              if (prop === 'href') return true
              target[prop] = value
              return true
            },
            get(target, prop) {
              if (prop === 'replace' || prop === 'assign') return noop
              const v = target[prop]
              return typeof v === 'function' ? v.bind(target) : v
            }
          })
        })
      } catch {
        /* ignore */
      }
    })
    await page.goto(`${base}/auth/callback`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await page.waitForTimeout(700)
    const bodyText = await page.locator('body').innerText().catch(() => '')
    const html = await page.content()
    const banned = /Account access|Signing you in|Completing sign-in|We are completing your secure login/i
    const hasInterstitial = banned.test(bodyText) || banned.test(html)
    const file = path.join(outDir, `auth-callback-silent-${vp.name}.png`)
    await page.screenshot({ path: file, fullPage: false, timeout: 8000, animations: 'disabled' })
    log.push(`auth-callback ${vp.name}: interstitial=${hasInterstitial} wrote ${file}`)
    console.log(log[log.length - 1])
    if (hasInterstitial) {
      throw new Error(`Auth callback still shows interstitial copy @ ${vp.name}`)
    }
  })

  // Portal login + forgot reference
  await withPage(browser, vp, async (page) => {
    await page.goto(`${base}/portal`, { waitUntil: 'domcontentloaded', timeout: 60000 })
    await dismissOverlays(page)
    await page.waitForSelector('#portal-email', { timeout: 15000 })
    const forgotVisible = await page.getByText(/Forgot your reference number/i).isVisible().catch(() => false)
    const file = path.join(outDir, `after-portal-login-${vp.name}.png`)
    await page.screenshot({ path: file, fullPage: false })
    log.push(`wrote ${file} forgotRefVisible=${forgotVisible}`)
    console.log(log[log.length - 1])
  })
}

await browser.close()
fs.writeFileSync(path.join(outDir, 'signed-in-dashboard-screenshot-run.log'), `${log.join('\n')}\n`)
console.log('done')
