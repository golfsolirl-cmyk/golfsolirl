#!/usr/bin/env node
/**
 * Capture logo-wave + captain CTA walkthrough artifacts for local preview.
 * Forces __gsolFlagWaveTime for exact t=0 / 1s / 2s stills.
 * Usage: node scripts/capture-logo-wave-artifacts.mjs [baseUrl]
 */
import { chromium } from 'playwright'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'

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

async function setWaveTime(page, t) {
  await page.evaluate((time) => {
    window.__gsolFlagWaveTime = time
  }, t)
  await page.waitForTimeout(120)
}

async function main() {
  const browser = await chromium.launch({
    headless: true,
    args: ['--autoplay-policy=no-user-gesture-required']
  })

  // ---- Desktop stills at t=0,1,2 + video ----
  {
    const context = await browser.newContext({
      viewport: { width: 1440, height: 900 },
      recordVideo: { dir: outDir, size: { width: 1440, height: 900 } },
      deviceScaleFactor: 2
    })
    const page = await context.newPage()
    await page.addInitScript(() => {
      window.__gsolFlagWaveTime = 0
    })
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.evaluate(() => window.scrollTo(0, 0))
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
    await page.waitForTimeout(200)

    const clip = await crestClip(page)
    const baseUsed = await page.locator('[data-crest-base="original"], [data-crest-lockup-wave="canvas"]').count()
    console.log('desktop waving crest count', baseUsed)

    for (const t of [0, 1, 2]) {
      await setWaveTime(page, t)
      await page.waitForTimeout(250)
      await page.screenshot({
        path: path.join(outDir, `logo-header-desktop-t${t}.png`),
        clip
      })
    }

    // Live wave for video
    await page.evaluate(() => {
      window.__gsolFlagWaveTime = null
    })
    await page.waitForTimeout(6500)
    await page.screenshot({
      path: path.join(outDir, 'logo-header-desktop-after.png'),
      clip
    })

    const vpath = await page.video().path()
    await context.close()
    if (vpath && existsSync(vpath)) {
      copyFileSync(vpath, path.join(outDir, 'flags-waving-desktop-raw.webm'))
      console.log('desktop video raw', vpath)
    }
  }

  // ---- Mobile stills + video ----
  {
    const context = await browser.newContext({
      viewport: { width: 390, height: 844 },
      recordVideo: { dir: outDir, size: { width: 390, height: 844 } },
      deviceScaleFactor: 3,
      isMobile: true,
      hasTouch: true
    })
    const page = await context.newPage()
    await page.addInitScript(() => {
      window.__gsolFlagWaveTime = 0
    })
    await page.goto(`${base}/`, { waitUntil: 'networkidle', timeout: 60000 })
    await dismissCookies(page)
    await page.evaluate(() => window.scrollTo(0, 0))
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
    await page.waitForTimeout(200)
    const clip = await crestClip(page)

    for (const t of [0, 1, 2]) {
      await setWaveTime(page, t)
      await page.waitForTimeout(250)
      await page.screenshot({
        path: path.join(outDir, `logo-header-mobile-t${t}.png`),
        clip
      })
    }

    await page.evaluate(() => {
      window.__gsolFlagWaveTime = null
    })
    await page.waitForTimeout(6500)
    await page.screenshot({
      path: path.join(outDir, 'logo-header-mobile-after.png'),
      clip
    })

    const vpath = await page.video().path()
    await context.close()
    if (vpath && existsSync(vpath)) {
      copyFileSync(vpath, path.join(outDir, 'flags-waving-mobile-raw.webm'))
      console.log('mobile video raw', vpath)
    }
  }

  // ---- Captain CTA (unchanged behaviour check) ----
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
    await page.evaluate(() => window.scrollTo({ top: window.innerHeight * 0.7, behavior: 'instant' }))
    await page.waitForTimeout(800)
    const cta = page
      .locator('[data-captain-planner-cta] button')
      .filter({ hasText: /golf captain/i })
      .first()
    await cta.waitFor({ state: 'visible', timeout: 15000 })
    await cta.click()
    await page.waitForTimeout(1200)
    const trip = page.locator('#itinerary-step-the-trip')
    await trip.waitFor({ state: 'visible', timeout: 10000 })
    console.log('trip step text:', JSON.stringify((await trip.innerText()).slice(0, 200)))
    await page.screenshot({ path: path.join(outDir, 'captain-cta-lands-on-the-trip.png') })
    await context.close()
  }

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
    const cta = page
      .locator('[data-captain-planner-cta] button')
      .filter({ hasText: /golf captain/i })
      .first()
    await cta.waitFor({ state: 'visible', timeout: 15000 })
    await Promise.all([page.waitForURL(/plan-your-trip/, { timeout: 15000 }), cta.click()])
    await page.waitForTimeout(1500)
    await page.locator('#itinerary-step-the-trip').waitFor({ state: 'visible', timeout: 10000 })
    console.log('other-page url', page.url())
    await page.screenshot({ path: path.join(outDir, 'captain-cta-other-page-plan-trip.png') })
    await context.close()
  }

  await browser.close()

  // Build comparison zooms with Pillow
  const { spawnSync } = await import('node:child_process')
  const py = `
from PIL import Image, ImageDraw, ImageFont
import numpy as np, os
out='/opt/cursor/artifacts'
orig=Image.open('public/images/newbf9f08a4-8fac-496b-8181-6f6b680d19c3.png').convert('RGBA')
# Flag zoom from master
oz=orig.crop((250,40,1000,280)).resize((900,360), Image.Resampling.LANCZOS)
oz.save(f'{out}/logo-before-original-flags-zoom.png')

def flag_zoom(path, dest):
    im=Image.open(path).convert('RGBA')
    w,h=im.size
    # top ~38% of crest crop — LANCZOS (not NEAREST) so zoom does not invent column jaggies
    z=im.crop((int(w*0.18), int(h*0.0), int(w*0.82), int(h*0.42)))
    z=z.resize((z.width*3, z.height*3), Image.Resampling.LANCZOS)
    z.save(dest)
    return z

z0=flag_zoom(f'{out}/logo-header-desktop-t0.png', f'{out}/logo-header-desktop-flags-zoom.png')
z1=flag_zoom(f'{out}/logo-header-desktop-t1.png', f'{out}/logo-header-desktop-t1-flags-zoom.png')
z2=flag_zoom(f'{out}/logo-header-desktop-t2.png', f'{out}/logo-header-desktop-t2-flags-zoom.png')
flag_zoom(f'{out}/logo-header-mobile-t0.png', f'{out}/logo-header-mobile-flags-zoom.png')

# Side-by-side original vs t0/t1/t2
def panel(imgs, labels, dest):
    h=max(i.height for i in imgs)
    w=sum(i.width for i in imgs)+12*(len(imgs)-1)
    canvas=Image.new('RGBA', (w, h+36), (255,255,255,255))
    draw=ImageDraw.Draw(canvas)
    x=0
    for im,lab in zip(imgs,labels):
        canvas.paste(im, (x, 28))
        draw.text((x+8, 6), lab, fill=(20,40,30,255))
        x += im.width+12
    canvas.save(dest)

# Resize original zoom to match t0 height
oz2=oz.resize((z0.width, z0.height), Image.Resampling.LANCZOS)
panel([oz2,z0,z1,z2], ['original','t=0','t=1s','t=2s'], f'{out}/logo-flags-compare-t0-t1-t2.png')

# Diff original master vs cleared+crops (pixel-perfect rest identity):
import json
meta=json.load(open('public/images/logo-flags/meta.json'))
cleared=Image.open('public/images/golfsol-crest-flags-cleared.png').convert('RGBA')
ie=Image.open('public/images/logo-flags/irish-flag.png')
es=Image.open('public/images/logo-flags/spanish-flag.png')
comp=cleared.copy()
ib, sb = meta['irish']['bbox'], meta['spanish']['bbox']
comp.paste(ie,(ib['x'],ib['y']),ie); comp.paste(es,(sb['x'],sb['y']),es)
diff=np.abs(np.array(orig).astype(np.int16)-np.array(comp).astype(np.int16)).mean()
print('offline rest recomposite mean abs diff', float(diff))
assert diff < 1.0, diff
print('ok')
`
  const r = spawnSync('python3', ['-c', py], {
    cwd: process.cwd(),
    encoding: 'utf8'
  })
  process.stdout.write(r.stdout || '')
  process.stderr.write(r.stderr || '')
  if (r.status !== 0) process.exit(r.status || 1)

  console.log('done')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
