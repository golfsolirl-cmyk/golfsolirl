/**
 * Playwright smoke for Trip Itinerary Builder — desktop + mobile.
 * Uses Vite preview; mocks /api/enquiry so nothing hits production Supabase.
 *
 * Usage: node scripts/itinerary-builder-playwright.mjs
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

const PORT = 4177
const BASE = `http://127.0.0.1:${PORT}`

async function waitForServer(url, tries = 60) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url)
      if (res.ok || res.status === 404) return
    } catch {
      /* retry */
    }
    await new Promise((r) => setTimeout(r, 500))
  }
  throw new Error(`Server not ready: ${url}`)
}

async function mockEnquiry(page) {
  await page.route('**/api/enquiry', async (route) => {
    const body = route.request().postDataJSON()
    await route.fulfill({
      status: 200,
      contentType: 'application/json',
      body: JSON.stringify({
        message: 'Your itinerary enquiry has been sent.',
        referenceId: 'GSOL-IB-TEST-001',
        ok: true,
        echoForm: body?.formPayload?.form || null
      })
    })
  })
}

async function clickContinue(page) {
  await page.getByRole('button', { name: /Continue|Your details/i }).click()
}

async function fillTripSteps(page) {
  await page.getByRole('button', { name: /^Society/i }).click()
  await page.getByRole('button', { name: /Long weekend/i }).click()
  await page.getByRole('button', { name: /Dublin/i }).click()
  await page.getByRole('button', { name: /Mixed handicaps/i }).click()
  await clickContinue(page)

  // Golf
  await page.getByRole('button', { name: /A mix/i }).first().click()
  await page.getByRole('button', { name: /You pick for us/i }).click()
  await page.getByRole('button', { name: /^Morning$/i }).click()
  await page.getByRole('button', { name: /Either \/ mix/i }).click()
  await page.getByRole('button', { name: /No — just play/i }).click()
  await clickContinue(page)

  // Base
  await page.getByRole('button', { name: /Near the courses/i }).click()
  await page.getByRole('button', { name: /Recommend one/i }).click()
  await clickContinue(page)

  // Transfers — defaults already on; continue
  await clickContinue(page)

  // Extras
  await clickContinue(page)

  // Glance — timeline visible
  await page.locator('.ib-day-timeline').waitFor({ state: 'visible' })
}

async function runViewport(browser, name, size) {
  const context = await browser.newContext({
    viewport: size,
    deviceScaleFactor: 1,
    permissions: ['clipboard-read', 'clipboard-write']
  })
  const page = await context.newPage()
  await mockEnquiry(page)

  // Homepage with embedded planner
  await page.goto(`${BASE}/`, { waitUntil: 'networkidle' })
  await page.locator('#plan-your-trip, #malaga-transfers').first().scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  await page.screenshot({
    path: path.join(artifacts, `homepage-planner-${name}.png`),
    fullPage: false
  })

  // Full planner page — step through
  await page.goto(`${BASE}/plan-your-trip`, { waitUntil: 'networkidle' })
  await page.screenshot({ path: path.join(artifacts, `plan-step-trip-${name}.png`) })

  await fillTripSteps(page)
  await page.screenshot({ path: path.join(artifacts, `plan-glance-${name}.png`), fullPage: true })

  // Share link restore
  const shareBtn = page.getByRole('button', { name: /Copy share link/i })
  await shareBtn.click()
  // Build share URL from page hash helper by reading clipboard or reconstructing
  const shareUrl = await page.evaluate(async () => {
    try {
      return await navigator.clipboard.readText()
    } catch {
      return null
    }
  })

  const effectiveShare =
    (shareUrl && shareUrl.includes('ib=') ? shareUrl : null) ||
    (await page.evaluate(() => document.documentElement.dataset.ibShareUrl || ''))

  if (effectiveShare && effectiveShare.includes('ib=')) {
    await page.goto(effectiveShare, { waitUntil: 'networkidle' })
    await page.waitForTimeout(700)
    await page.screenshot({ path: path.join(artifacts, `plan-share-restore-${name}.png`) })
    console.log(`[${name}] share restore ok`, page.url().includes('ib='))
    // Return to glance flow via full planner and re-walk to submit (share restore lands on trip step)
    await page.goto(`${BASE}/plan-your-trip`, { waitUntil: 'networkidle' })
    await fillTripSteps(page)
  } else {
    console.log(`[${name}] share URL missing after copy`)
  }

  await clickContinue(page) // details
  const detailsForm = page.locator('form').filter({ has: page.locator('#itinerary-terms') })
  await detailsForm.getByRole('textbox', { name: /Full name/i }).fill('Test Captain')
  await detailsForm.getByRole('textbox', { name: /^Email$/i }).fill('test.captain@example.com')
  await detailsForm.getByRole('textbox', { name: /WhatsApp \/ phone/i }).fill('+353871234567')
  await page.locator('#itinerary-terms').check()
  await page.getByRole('button', { name: /Send my trip plan/i }).click()
  await page.locator('.ib-success').waitFor({ state: 'visible', timeout: 15000 })
  await page.screenshot({ path: path.join(artifacts, `plan-success-${name}.png`), fullPage: true })

  await context.close()
  return { shareUrl }
}

async function main() {
  const preview = spawn(
    'npx',
    ['vite', 'preview', '--host', '127.0.0.1', '--port', String(PORT)],
    { cwd: root, stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env } }
  )
  let previewLog = ''
  preview.stdout.on('data', (d) => {
    previewLog += d.toString()
  })
  preview.stderr.on('data', (d) => {
    previewLog += d.toString()
  })

  try {
    await waitForServer(BASE)
    const browser = await chromium.launch({ headless: true })
    await runViewport(browser, 'desktop', { width: 1440, height: 900 })
    await runViewport(browser, 'mobile', { width: 390, height: 844 })

    // Email artifact already written by earlier node script; screenshot it
    const emailPath = path.join(artifacts, 'itinerary-confirmation-email.html')
    if (fs.existsSync(emailPath)) {
      const page = await browser.newPage({ viewport: { width: 800, height: 1100 } })
      await page.goto(`file://${emailPath}`, { waitUntil: 'load' })
      await page.screenshot({
        path: path.join(artifacts, 'itinerary-confirmation-email.png'),
        fullPage: true
      })
      await page.close()
    }

    await browser.close()
    console.log('Playwright itinerary flow OK')
    fs.writeFileSync(path.join(artifacts, 'itinerary-playwright.log'), previewLog.slice(-4000))
  } finally {
    preview.kill('SIGTERM')
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
