/**
 * Capture walkthrough screenshots/video for captain CTA, date validation, header chrome.
 * Usage: node scripts/capture-walkthrough-artifacts.mjs [baseUrl]
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const base = process.argv[2] || 'http://127.0.0.1:5173'
const outDir = '/opt/cursor/artifacts'
mkdirSync(outDir, { recursive: true })

const dismissCookies = async (page) => {
  const btn = page.getByRole('button', { name: /accept|agree|allow/i }).first()
  try {
    if (await btn.isVisible({ timeout: 2500 })) await btn.click({ timeout: 2000 })
  } catch {
    /* no banner */
  }
}

const main = async () => {
  const browser = await chromium.launch({
    headless: true,
    args: ['--disable-web-security']
  })

  // Desktop header + flags video
  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'no-preference'
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.waitForTimeout(800)
    await page.locator('[data-site-header]').screenshot({
      path: path.join(outDir, 'header-desktop-after.png')
    })

    // Flags waving video (short)
    await page.video?.path?.()
    const logo = page.locator('[data-waving-logo-flags]').first()
    await page.locator('a[aria-label="GolfSol Ireland home"]').screenshot({
      path: path.join(outDir, 'logo-flags-desktop.png')
    })

    // Record with page.screencast alternative: use CDP Page.startScreencast is heavy;
    // instead take a few frames via video context.
    await context.close()
  }

  // Desktop with video context for flags
  {
    const context = await browser.newContext({
      viewport: { width: 900, height: 700 },
      recordVideo: { dir: outDir, size: { width: 900, height: 700 } },
      reducedMotion: 'no-preference'
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    // Zoom into logo area by scrolling to top and waiting for wave animation
    await page.evaluate(() => window.scrollTo(0, 0))
    await page.waitForTimeout(5500)
    const videoPath = await page.video().path()
    await context.close()
    // Rename video
    const { renameSync, copyFileSync, existsSync } = await import('node:fs')
    if (existsSync(videoPath)) {
      copyFileSync(videoPath, path.join(outDir, 'flags-waving-demo.webm'))
      console.log('video', videoPath)
    }
  }

  // Mobile header
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
      reducedMotion: 'no-preference'
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.locator('[data-site-header]').screenshot({
      path: path.join(outDir, 'header-mobile-after.png')
    })
    await page.getByRole('button', { name: /open navigation menu/i }).click()
    await page.waitForTimeout(400)
    await page.locator('[data-site-header]').screenshot({
      path: path.join(outDir, 'header-mobile-burger-open.png')
    })
    await page.getByRole('button', { name: /close navigation menu/i }).click()
    await page.waitForTimeout(200)

    // Floating CTA — scroll past hero
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.55))
    await page.waitForTimeout(600)
    const cta = page.locator('[data-captain-planner-cta]')
    if (await cta.count()) {
      await page.screenshot({ path: path.join(outDir, 'floating-cta-mobile.png'), fullPage: false })
      await cta.getByRole('button', { name: 'Dismiss' }).click()
      await page.waitForTimeout(300)
      await page.screenshot({ path: path.join(outDir, 'floating-cta-dismissed.png'), fullPage: false })
    } else {
      console.warn('CTA not found on mobile')
    }
    await context.close()
  }

  // Desktop floating CTA (fresh session)
  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
      reducedMotion: 'no-preference'
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.evaluate(() => window.scrollTo(0, window.innerHeight * 0.55))
    await page.waitForTimeout(600)
    if (await page.locator('[data-captain-planner-cta]').count()) {
      await page.screenshot({ path: path.join(outDir, 'floating-cta-desktop.png'), fullPage: false })
    }
    await context.close()
  }

  // Captain hint + date validation on /quote
  {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 900 },
      reducedMotion: 'no-preference'
    })
    const page = await context.newPage()
    await page.goto(`${base}/quote`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.waitForTimeout(500)
    // Focus name field for hint
    const nameInput = page.locator('#quote-form input[autocomplete="name"], form input[autocomplete="name"]').first()
    await nameInput.scrollIntoViewIfNeeded()
    await nameInput.focus()
    await page.waitForTimeout(500)
    await page.locator('#quote-form, [id="quote-form"]').first().screenshot({
      path: path.join(outDir, 'captain-hint-desktop.png')
    })

    // Date validation: set past date and submit
    const dateFrom = page.locator('input[type="date"]').first()
    await dateFrom.evaluate((el) => {
      el.value = '2020-01-15'
      el.dispatchEvent(new Event('input', { bubbles: true }))
      el.dispatchEvent(new Event('change', { bubbles: true }))
    })
    // Fill required bits minimally then submit
    await page.locator('input[autocomplete="name"]').first().fill('Test Captain')
    await page.locator('input[type="email"]').first().fill('captain@example.com')
    await page.locator('input[type="tel"]').first().fill('+353871234567')
    const golfers = page.locator('select').filter({ hasText: /golfer|Select/i }).first()
    if (await golfers.count()) {
      const opts = await golfers.locator('option').allTextContents()
      const pick = opts.find((o) => /\d/.test(o))
      if (pick) await golfers.selectOption({ label: pick })
    }
    // Accept terms if present
    const terms = page.locator('input[type="checkbox"]').last()
    if (await terms.count()) {
      try {
        await terms.check({ force: true })
      } catch {
        /* */
      }
    }
    await page.locator('button[type="submit"]').first().click()
    await page.waitForTimeout(800)
    await page.screenshot({ path: path.join(outDir, 'date-validation-error.png'), fullPage: false })

    // Date picker visual (native may not show in headless) — still show min attribute field
    await dateFrom.screenshot({ path: path.join(outDir, 'date-picker-past-disabled.png') })
    await context.close()
  }

  // Mobile captain hint
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true
    })
    const page = await context.newPage()
    await page.goto(`${base}/quote`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    const nameInput = page.locator('input[autocomplete="name"]').first()
    await nameInput.scrollIntoViewIfNeeded()
    await nameInput.focus()
    await page.waitForTimeout(500)
    await page.screenshot({ path: path.join(outDir, 'captain-hint-mobile.png'), fullPage: false })
    await context.close()
  }

  await browser.close()
  console.log('Artifacts written to', outDir)
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
