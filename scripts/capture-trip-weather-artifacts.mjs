/**
 * Capture trip weather card on /plan-your-trip — live forecast + typical conditions,
 * desktop and mobile. Expects Vite (or preview) already running.
 *
 * Usage: node scripts/capture-trip-weather-artifacts.mjs [baseUrl]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE = process.argv[2] || 'http://127.0.0.1:5173'
const artifacts = '/opt/cursor/artifacts'
fs.mkdirSync(artifacts, { recursive: true })

function isoPlus(days) {
  const d = new Date()
  d.setDate(d.getDate() + days)
  const y = d.getFullYear()
  const m = String(d.getMonth() + 1).padStart(2, '0')
  const day = String(d.getDate()).padStart(2, '0')
  return `${y}-${m}-${day}`
}

async function clickContinue(page) {
  await page.getByRole('button', { name: /Continue|Your details/i }).click()
}

async function dismissCookies(page) {
  const reject = page.getByRole('button', { name: /reject all/i })
  if (await reject.count()) {
    await reject.first().click({ timeout: 3000 }).catch(() => {})
    await page.waitForTimeout(300)
  }
}

async function walkToDetails(page, startIso) {
  await page.goto(`${BASE}/plan-your-trip`, { waitUntil: 'networkidle' })
  await dismissCookies(page)
  await page.getByRole('button', { name: /^Society|^Club/i }).first().click()
  await page.locator('input[type="date"]').first().fill(startIso)
  await page.getByRole('button', { name: /Long weekend/i }).click()
  await page.getByRole('button', { name: /Dublin/i }).click()
  await page.getByRole('button', { name: /Mixed handicaps/i }).click()
  await clickContinue(page)

  await page.getByRole('button', { name: /A mix|mix of/i }).first().click()
  await page.getByRole('button', { name: /You pick for us/i }).click()
  await page.getByRole('button', { name: /^Morning$/i }).click()
  await page.getByRole('button', { name: /Either|mix/i }).first().click()
  const competition = page.getByRole('button', { name: /No — just play|No formal/i })
  if (await competition.count()) await competition.first().click()
  await clickContinue(page)

  await page.getByRole('button', { name: /Near the courses/i }).click()
  await page.getByRole('button', { name: /Recommend one/i }).click()
  await clickContinue(page)
  await clickContinue(page)
  await clickContinue(page)
  await clickContinue(page) // glance → details
}

async function capture(page, label, expectTypical) {
  const card = page.locator('aside').filter({ hasText: /Captain,/i }).first()
  await card.waitFor({ state: 'visible', timeout: 20000 })
  if (expectTypical) {
    await page.getByText(/Typical for these dates/i).first().waitFor({ state: 'visible', timeout: 10000 })
  } else {
    await page.getByText(/Live forecast/i).first().waitFor({ state: 'visible', timeout: 10000 })
  }
  await dismissCookies(page)
  await card.scrollIntoViewIfNeeded()
  await page.waitForTimeout(400)
  const shot = path.join(artifacts, label)
  await card.screenshot({ path: shot })
  // Context shot: card + submit button
  const submit = page.getByRole('button', { name: /Send my trip plan/i })
  if (await submit.count()) {
    await submit.first().scrollIntoViewIfNeeded()
    await page.waitForTimeout(200)
  }
  await page.screenshot({ path: shot.replace('.png', '-context.png'), fullPage: false })
  return shot
}

async function runViewport(browser, name, size, startIso, mode) {
  const context = await browser.newContext({ viewport: size, deviceScaleFactor: 1 })
  const page = await context.newPage()
  await walkToDetails(page, startIso)
  const file = `trip-weather-${mode}-${name}.png`
  const shot = await capture(page, file, mode === 'typical')
  console.log('wrote', shot)
  await context.close()
}

async function main() {
  const health = await fetch(`${BASE}/plan-your-trip`)
  if (!health.ok) throw new Error(`Server not ready at ${BASE}`)

  // Smoke API first
  const nearStart = isoPlus(3)
  const nearEnd = isoPlus(6)
  const farStart = '2027-06-10'
  const farEnd = '2027-06-13'
  const nearApi = await fetch(
    `${BASE}/api/weather?start=${nearStart}&end=${nearEnd}&area=Marbella`
  ).then((r) => r.json())
  const farApi = await fetch(
    `${BASE}/api/weather?start=${farStart}&end=${farEnd}&area=Estepona`
  ).then((r) => r.json())
  console.log('api near', nearApi.mode, nearApi.days?.length)
  console.log('api far', farApi.mode, farApi.days?.length)
  fs.writeFileSync(
    path.join(artifacts, 'trip-weather-api-smoke.json'),
    JSON.stringify({ nearApi, farApi }, null, 2)
  )

  const browser = await chromium.launch({ headless: true })
  try {
    await runViewport(browser, 'desktop', { width: 1280, height: 900 }, nearStart, 'live')
    await runViewport(browser, 'mobile', { width: 390, height: 844 }, nearStart, 'live')
    await runViewport(browser, 'desktop', { width: 1280, height: 900 }, farStart, 'typical')
    await runViewport(browser, 'mobile', { width: 390, height: 844 }, farStart, 'typical')
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
