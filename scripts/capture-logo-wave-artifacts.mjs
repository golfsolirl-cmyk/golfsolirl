#!/usr/bin/env node
/**
 * Capture logo-wave + captain CTA walkthrough artifacts for local preview.
 * Usage: node scripts/capture-logo-wave-artifacts.mjs [baseUrl]
 */
import { chromium } from 'playwright'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const base = (process.argv[2] || 'http://127.0.0.1:4173').replace(/\/$/, '')
const outDir = '/opt/cursor/artifacts'
mkdirSync(outDir, { recursive: true })

async function dismissCookies(page) {
  for (const label of [/accept all/i, /accept/i, /got it/i, /agree/i]) {
    const btn = page.getByRole('button', { name: label }).first()
    if (await btn.isVisible().catch(() => false)) {
      await btn.click({ timeout: 2000 }).catch(() => {})
      break
    }
  }
}

async function recordLogo(page, { width, height, videoName, stillName, zoom }) {
  await page.setViewportSize({ width, height })
  await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
  await dismissCookies(page)
  await page.evaluate(() => {
    try {
      sessionStorage.clear()
      localStorage.removeItem('gsol-captain-planner-cta-dismissed')
    } catch {}
  })
  await page.reload({ waitUntil: 'networkidle' })
  await dismissCookies(page)

  const logo = page.locator('[data-site-header] img, header img, .ge-navbar img').first()
  await logo.waitFor({ state: 'visible', timeout: 15000 })
  const box = await logo.boundingBox()
  if (!box) throw new Error('logo bbox missing')

  // Zoomed crop around crest
  const pad = zoom ? 24 : 8
  const clip = {
    x: Math.max(0, box.x - pad),
    y: Math.max(0, Math.min(box.y - pad, height - 20)),
    width: Math.min(width - 8, box.width + pad * 2),
    height: Math.min(height - 8, box.height + pad * 2 + 20)
  }

  await page.screenshot({
    path: path.join(outDir, stillName),
    clip
  })

  // Record ~6s of the logo region via CDP screencast frames → webm via page.video
  // Playwright context video is full page; we record full header then note path.
  await page.waitForTimeout(6200)
  await page.screenshot({
    path: path.join(outDir, stillName.replace('-after', '-after-t6')),
    clip
  })

  return { clip, videoName }
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  })

  // Desktop video context
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: outDir, size: { width: 1440, height: 900 } },
      deviceScaleFactor: 2
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    // Focus header crest — scroll to top
    await page.evaluate(() => window.scrollTo(0, 0))
    const logo = page.locator('header img, [data-site-header] img').first()
    await logo.waitFor({ state: 'visible', timeout: 20000 })
    const box = await logo.boundingBox()
    const clip = {
      x: Math.max(0, (box?.x || 40) - 30),
      y: Math.max(0, (box?.y || 0) - 10),
      width: Math.min(700, (box?.width || 200) + 60),
      height: Math.min(280, (box?.height || 140) + 40)
    }
    await page.screenshot({ path: path.join(outDir, 'logo-header-desktop-after.png'), clip })
    // Hold for waving
    await page.waitForTimeout(6500)
    await page.screenshot({ path: path.join(outDir, 'logo-header-desktop-after-frame.png'), clip })
    const vpath = await page.video().path()
    await context.close()
    // Rename video
    const { renameSync, copyFileSync, existsSync } = await import('node:fs')
    if (vpath && existsSync(vpath)) {
      copyFileSync(vpath, path.join(outDir, 'flags-waving-desktop-raw.webm'))
      console.log('desktop video raw', vpath)
    }
  }

  // Mobile video
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      recordVideo: { dir: outDir, size: { width: 390, height: 844 } },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.evaluate(() => window.scrollTo(0, 0))
    const logo = page.locator('header img, [data-site-header] img').first()
    await logo.waitFor({ state: 'visible', timeout: 20000 })
    const box = await logo.boundingBox()
    const clip = {
      x: Math.max(0, (box?.x || 8) - 12),
      y: Math.max(0, (box?.y || 0) - 6),
      width: Math.min(380, (box?.width || 120) + 24),
      height: Math.min(220, (box?.height || 110) + 24)
    }
    await page.screenshot({ path: path.join(outDir, 'logo-header-mobile-after.png'), clip })
    await page.waitForTimeout(6500)
    await page.screenshot({ path: path.join(outDir, 'logo-header-mobile-after-frame.png'), clip })
    const vpath = await page.video().path()
    await context.close()
    const { copyFileSync, existsSync } = await import('node:fs')
    if (vpath && existsSync(vpath)) {
      copyFileSync(vpath, path.join(outDir, 'flags-waving-mobile-raw.webm'))
      console.log('mobile video raw', vpath)
    }
  }

  // Captain CTA on homepage
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2
    })
    const page = await context.newPage()
    await page.addInitScript(() => {
      try {
        sessionStorage.clear()
      } catch {}
    })
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    // Scroll past hero so CTA appears
    await page.evaluate(async () => {
      const vh = window.innerHeight
      window.scrollTo({ top: vh * 0.7, behavior: 'instant' })
    })
    await page.waitForTimeout(800)
    const cta = page.locator('[data-captain-planner-cta] button').filter({ hasText: /golf captain/i }).first()
    await cta.waitFor({ state: 'visible', timeout: 15000 })
    await cta.click()
    await page.waitForTimeout(1200)
    const trip = page.locator('#itinerary-step-the-trip')
    await trip.waitFor({ state: 'visible', timeout: 10000 })
    const text = await trip.innerText()
    console.log('trip step text:', JSON.stringify(text.slice(0, 200)))
    await page.screenshot({
      path: path.join(outDir, 'captain-cta-lands-on-the-trip.png'),
      fullPage: false
    })
    // Also crop the step heading
    const tbox = await trip.boundingBox()
    if (tbox) {
      await page.screenshot({
        path: path.join(outDir, 'captain-cta-the-trip-heading.png'),
        clip: {
          x: Math.max(0, tbox.x - 20),
          y: Math.max(0, tbox.y - 40),
          width: Math.min(900, tbox.width + 40),
          height: Math.min(320, tbox.height + 180)
        }
      })
    }
    await context.close()
  }

  // Captain CTA from /quote
  {
    const context = await browser.newContext({ viewport: { width: 1280, height: 800 } })
    const page = await context.newPage()
    await page.addInitScript(() => {
      try {
        sessionStorage.clear()
      } catch {}
    })
    await page.goto(`${base}/quote`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 0.7, behavior: 'instant' }))
    await page.waitForTimeout(800)
    const cta = page.locator('[data-captain-planner-cta] button').filter({ hasText: /golf captain/i }).first()
    await cta.waitFor({ state: 'visible', timeout: 15000 })
    await Promise.all([
      page.waitForURL(/plan-your-trip/, { timeout: 15000 }),
      cta.click()
    ])
    await page.waitForTimeout(1500)
    const trip = page.locator('#itinerary-step-the-trip')
    await trip.waitFor({ state: 'visible', timeout: 10000 })
    console.log('other-page url', page.url())
    await page.screenshot({ path: path.join(outDir, 'captain-cta-other-page-plan-trip.png') })
    await context.close()
  }

  await browser.close()
  console.log('done')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
