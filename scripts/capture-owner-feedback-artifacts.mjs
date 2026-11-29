#!/usr/bin/env node
/**
 * Capture owner-feedback PR artifacts: logo wave desktop/mobile, zoomed crest,
 * and before/after stills for AGP + van + gallery swaps.
 */
import { chromium } from 'playwright'
import { copyFileSync, existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { execFileSync } from 'node:child_process'

const require = createRequire(import.meta.url)
const { createCanvas, loadImage } = (() => {
  try {
    return require('@napi-rs/canvas')
  } catch {
    return { createCanvas: null, loadImage: null }
  }
})()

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

async function crestClip(page) {
  const logo = page
    .locator('[data-crest-lockup] canvas, [data-waving-logo-flags] canvas, [data-crest-lockup] img, header img')
    .first()
  await logo.waitFor({ state: 'visible', timeout: 20000 })
  const box = await logo.boundingBox()
  if (!box) throw new Error('crest bbox missing')
  return {
    x: Math.max(0, box.x - 16),
    y: Math.max(0, box.y - 8),
    width: Math.min(640, box.width + 32),
    height: Math.min(360, box.height + 28)
  }
}

async function waitForWave(page) {
  await page.waitForSelector('[data-crest-lockup="waving"], [data-crest-lockup-wave="canvas"]', {
    timeout: 20000
  })
  await page.waitForFunction(
    () => {
      const canvas = document.querySelector('[data-waving-logo-flags] canvas')
      if (!canvas) return false
      const el = /** @type {HTMLCanvasElement} */ (canvas)
      return el.getAttribute('data-flag-ready') === '1' && el.width > 8 && el.height > 8
    },
    { timeout: 20000 }
  )
}

async function setWaveTime(page, t) {
  await page.evaluate((time) => {
    window.__gsolFlagWaveTime = time
  }, t)
  await page.waitForTimeout(150)
}

async function recordCrestVideo(browser, opts) {
  const { viewport, dpr, isMobile, outName } = opts
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: dpr,
    isMobile: !!isMobile,
    hasTouch: !!isMobile,
    recordVideo: { dir: outDir, size: viewport }
  })
  const page = await context.newPage()
  await page.addInitScript(() => {
    window.__gsolFlagWaveTime = null
  })
  await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
  await dismissCookies(page)
  await page.evaluate(() => window.scrollTo(0, 0))
  await waitForWave(page)
  await page.waitForTimeout(5500)
  const clip = await crestClip(page)
  await page.screenshot({
    path: path.join(outDir, `${outName}-still.png`),
    clip
  })
  // Zoomed crop of flags area
  const zoom = {
    x: clip.x + clip.width * 0.15,
    y: clip.y,
    width: clip.width * 0.7,
    height: clip.height * 0.55
  }
  await page.screenshot({
    path: path.join(outDir, `${outName}-flags-zoom.png`),
    clip: zoom
  })
  const video = page.video()
  await context.close()
  if (video) {
    const vpath = await video.path()
    const raw = path.join(outDir, `${outName}-raw.webm`)
    copyFileSync(vpath, raw)
    const mp4 = path.join(outDir, `${outName}.mp4`)
    try {
      execFileSync(
        'ffmpeg',
        ['-y', '-i', raw, '-c:v', 'libx264', '-pix_fmt', 'yuv420p', '-an', '-movflags', '+faststart', mp4],
        { stdio: 'ignore' }
      )
      console.log('wrote', mp4)
    } catch (e) {
      console.warn('ffmpeg failed, keeping webm', e.message)
      copyFileSync(raw, path.join(outDir, `${outName}.webm`))
    }
  }
}

async function shotSection(page, selector, outName) {
  const el = page.locator(selector).first()
  if (!(await el.count())) {
    console.warn('missing', selector)
    return false
  }
  await el.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await el.screenshot({ path: path.join(outDir, outName) })
  console.log('shot', outName)
  return true
}

async function main() {
  // Before stills from the old asset files themselves
  if (createCanvas && loadImage) {
    const pairs = [
      {
        before: 'public/images/transfers/malaga-airport-golf-transfers.webp',
        after: 'public/images/transport-moment-arrivals.webp',
        name: 'agp-golf'
      },
      {
        before: 'public/images/fpf-cover-ba19c50a-8f84-4a1c-89ce-60aa6278573f.webp',
        after: 'public/images/customer-trips/van-at-la-reserva.jpg',
        name: 'van-fleet-hero'
      },
      {
        before: 'public/images/homepage-hero-van.jpg',
        after: 'public/images/customer-trips/van-doors-open.jpg',
        name: 'van-branded-hero'
      },
      {
        before: 'public/images/fleet-golden-hour-rebranded.png',
        after: 'public/images/customer-trips/van-to-buggy.jpg',
        name: 'van-rebranded-fleet'
      },
      {
        before: 'public/images/ge-premium-golf-fairway-coastal.webp',
        after: 'public/images/customer-trips/evening-range.jpg',
        name: 'gallery-fairway'
      },
      {
        before: 'public/images/ge-premium-resort-hotel-hero.webp',
        after: 'public/images/customer-trips/hotel-terrace.jpg',
        name: 'gallery-hotel'
      }
    ]
    for (const p of pairs) {
      if (!existsSync(p.before) || !existsSync(p.after)) continue
      const a = await loadImage(p.before)
      const b = await loadImage(p.after)
      const h = 420
      const aw = Math.round((a.width / a.height) * h)
      const bw = Math.round((b.width / b.height) * h)
      const canvas = createCanvas(aw + bw + 48, h + 48)
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#0b1a14'
      ctx.fillRect(0, 0, canvas.width, canvas.height)
      ctx.fillStyle = '#fbe8b5'
      ctx.font = 'bold 18px sans-serif'
      ctx.fillText('BEFORE', 16, 28)
      ctx.fillText('AFTER', aw + 32, 28)
      ctx.drawImage(a, 12, 36, aw, h)
      ctx.drawImage(b, aw + 28, 36, bw, h)
      writeFileSync(path.join(outDir, `${p.name}-before-after.png`), canvas.toBuffer('image/png'))
      console.log('pair', p.name)
    }
  }

  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  })

  await recordCrestVideo(browser, {
    viewport: { width: 1440, height: 900 },
    dpr: 2,
    outName: 'logo-wave-desktop'
  })
  await recordCrestVideo(browser, {
    viewport: { width: 390, height: 844 },
    dpr: 3,
    isMobile: true,
    outName: 'logo-wave-mobile'
  })

  // Page section after shots
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 2
    })
    const page = await context.newPage()
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await waitForWave(page)
    await setWaveTime(page, 1.2)
    const clip = await crestClip(page)
    await page.screenshot({
      path: path.join(outDir, 'logo-header-zoomed-clean-edges.png'),
      clip: {
        x: clip.x + clip.width * 0.12,
        y: clip.y,
        width: clip.width * 0.76,
        height: clip.height * 0.58
      }
    })

    // Homepage fleet / AGP band
    await shotSection(page, 'img[src*="van-at-la-reserva"], img[alt*="La Reserva"]', 'after-homepage-agp-van.png')
    await shotSection(page, 'img[src*="van-doors-open"]', 'after-homepage-fleet-highlight.png')
    await shotSection(page, '#past-customers, .home-customer-trips-gallery', 'after-homepage-gallery.png')

    await page.goto(`${base}/services/transport`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => null)
    await dismissCookies(page)
    await shotSection(page, 'img[src*="van-to-buggy"], img[src*="van-at-la-reserva"]', 'after-transport-fleet.png')

    await page.goto(`${base}/transfers/malaga-airport-golf-transfers`, {
      waitUntil: 'networkidle',
      timeout: 60000
    }).catch(() => null)
    await dismissCookies(page)
    await page.screenshot({
      path: path.join(outDir, 'after-agp-transfers-page.png'),
      fullPage: false
    })

    await page.goto(`${base}/golf-courses`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => null)
    await dismissCookies(page)
    await page.screenshot({
      path: path.join(outDir, 'after-golf-courses-page.png'),
      fullPage: false
    })

    await page.goto(`${base}/accommodation`, { waitUntil: 'networkidle', timeout: 60000 }).catch(() => null)
    await dismissCookies(page)
    await page.screenshot({
      path: path.join(outDir, 'after-accommodation-page.png'),
      fullPage: false
    })

    await context.close()
  }

  // Production before shots for AGP page hero (composite banner)
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      deviceScaleFactor: 1
    })
    const page = await context.newPage()
    try {
      await page.goto('https://www.golfsolirl.com/transfers/malaga-airport-golf-transfers', {
        waitUntil: 'domcontentloaded',
        timeout: 45000
      })
      await dismissCookies(page)
      await page.waitForTimeout(1500)
      await page.screenshot({
        path: path.join(outDir, 'before-agp-transfers-page.png'),
        fullPage: false
      })
      await page.goto('https://www.golfsolirl.com/', { waitUntil: 'domcontentloaded', timeout: 45000 })
      await dismissCookies(page)
      await page.waitForTimeout(1200)
      await page.screenshot({
        path: path.join(outDir, 'before-homepage-top.png'),
        fullPage: false
      })
    } catch (e) {
      console.warn('production before shots skipped', e.message)
    }
    await context.close()
  }

  await browser.close()
  console.log('done artifacts in', outDir)
}

main().catch((e) => {
  console.error(e)
  process.exit(1)
})
