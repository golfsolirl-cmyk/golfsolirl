/**
 * Capture day-by-day itinerary journey map (desktop + mobile) on the glance step.
 * Prefers a known hotel + course so pins and drive estimates appear.
 *
 * Usage: node scripts/capture-itinerary-journey-map.mjs
 */
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const artifacts = '/opt/cursor/artifacts'
fs.mkdirSync(artifacts, { recursive: true })

const PORT = 4188
const BASE = `http://127.0.0.1:${PORT}`

async function waitForServer(url, tries = 80) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 404) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 400))
  }
  throw new Error(`Server not ready: ${url}`)
}

async function clickContinue(page) {
  await page.locator('.ib-wizard').getByRole('button', { name: /^Continue$/i }).click({ force: true })
}

async function fillToGlanceWithMappedPlaces(page) {
  await page.getByRole('button', { name: /Reject all/i }).click({ timeout: 3000 }).catch(() => {})
  await page.getByRole('button', { name: /Club & society|Society/i }).click()
  await page.getByRole('button', { name: /Long weekend/i }).click()
  await page.getByRole('button', { name: /Dublin/i }).click()
  await page.getByRole('button', { name: /Mixed handicaps/i }).click()
  const dateInput = page.locator('input[type="date"]').first()
  if (await dateInput.count()) {
    // Must be a future Costa season date (#117 past-date guard).
    await dateInput.fill('2027-05-12')
  }
  await clickContinue(page)
  await page.waitForTimeout(250)

  await page.getByRole('button', { name: /A mix/i }).first().click()
  await page.getByRole('button', { name: /I’ll pick|I'll pick/i }).first().click()
  await page.getByRole('button', { name: /La Cala Golf Resort/i }).first().click()
  await page.getByRole('button', { name: /^Morning$/i }).click()
  await page.getByRole('button', { name: /Either \/ mix/i }).click()
  await page.getByRole('button', { name: /No — just play/i }).click()
  await clickContinue(page)
  await page.waitForTimeout(250)

  await page.getByRole('button', { name: /Near the courses/i }).click()
  await page.getByRole('button', { name: /I’ll pick a hotel|I'll pick a hotel/i }).click()
  await page.getByRole('button', { name: /Hotel Angela/i }).first().click()
  await clickContinue(page)
  await page.waitForTimeout(200)
  await clickContinue(page)
  await page.waitForTimeout(200)
  await clickContinue(page)

  await page.locator('.ib-journey-map').waitFor({ state: 'visible', timeout: 20000 })
}

async function capture(browser, name, size) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await page.addInitScript(() => {
    localStorage.setItem(
      'gsol-preferred-first-name-skip-v1',
      JSON.stringify({ skippedAt: new Date().toISOString() })
    )
  })
  await page.goto(`${BASE}/plan-your-trip`, { waitUntil: 'networkidle' })
  await fillToGlanceWithMappedPlaces(page)

  const map = page.locator('.ib-journey-map')
  await map.scrollIntoViewIfNeeded()
  await page.waitForTimeout(600)
  await map.screenshot({
    path: path.join(artifacts, `itinerary-journey-map-${name}-day1.png`)
  })

  const next = page.getByRole('button', { name: /Next day/i })
  if (await next.isEnabled()) {
    await next.click({ force: true })
    await page.waitForTimeout(500)
    await map.screenshot({
      path: path.join(artifacts, `itinerary-journey-map-${name}-day2.png`)
    })
  }

  await page.screenshot({
    path: path.join(artifacts, `itinerary-journey-glance-${name}.png`),
    fullPage: false
  })

  await context.close()
}

async function main() {
  const preview = spawn(
    'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT)],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env } }
  )
  let log = ''
  preview.stdout.on('data', (d) => {
    log += d.toString()
  })
  preview.stderr.on('data', (d) => {
    log += d.toString()
  })

  try {
    await waitForServer(BASE)
    const browser = await chromium.launch({ headless: true })
    await capture(browser, 'desktop', { width: 1440, height: 900 })
    await capture(browser, 'mobile', { width: 390, height: 844 })
    await browser.close()
    fs.writeFileSync(path.join(artifacts, 'itinerary-journey-capture.log'), log.slice(-3000))
    console.log('Journey map capture OK')
  } finally {
    preview.kill('SIGTERM')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
