/**
 * Capture /quote form course+hotel drive pairing + transfer route captions.
 * Usage: node scripts/capture-quote-drive-map-artifacts.mjs [baseUrl]
 */
import fs from 'node:fs'
import path from 'node:path'
import { chromium } from 'playwright'

const BASE = process.argv[2] || 'http://127.0.0.1:4173'
const artifacts = '/opt/cursor/artifacts'
fs.mkdirSync(artifacts, { recursive: true })

async function dismiss(page) {
  for (let i = 0; i < 4; i++) {
    const skip = page.getByRole('button', { name: /^Skip$/i })
    const reject = page.getByRole('button', { name: /reject all/i })
    if (await skip.count()) await skip.first().click({ force: true }).catch(() => {})
    if (await reject.count()) await reject.first().click({ force: true }).catch(() => {})
    await page.evaluate(() => {
      document.querySelector('[data-preferred-name-prompt]')?.remove()
      document.querySelector('.gsol-cookie-banner')?.remove()
    })
    await page.waitForTimeout(200)
  }
}

async function setupQuote(page) {
  await page.goto(`${BASE}/quote`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  await page.waitForTimeout(800)
  await dismiss(page)
  await page.evaluate(() => {
    for (const label of ['Golf courses', 'Accommodation', 'Transfers']) {
      const btn = [...document.querySelectorAll('button[data-service-chip], button')].find((b) =>
        new RegExp(label, 'i').test(b.textContent || '')
      )
      if (btn && btn.getAttribute('aria-pressed') === 'false') btn.click()
    }
  })
  await page.waitForTimeout(400)
  await dismiss(page)
}

async function pickFromSearch(page, inputIdSubstring, optionText) {
  await page.evaluate(
    ({ inputIdSubstring, optionText }) => {
      const input = [...document.querySelectorAll('input')].find((el) =>
        (el.id || '').includes(inputIdSubstring)
      )
      if (!input) throw new Error(`input ${inputIdSubstring} missing`)
      input.scrollIntoView({ block: 'center' })
      input.focus()
      input.value = ''
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.value = optionText.slice(0, 10)
      input.dispatchEvent(new Event('input', { bubbles: true }))
      input.dispatchEvent(new Event('focus', { bubbles: true }))
    },
    { inputIdSubstring, optionText }
  )
  await page.waitForTimeout(450)
  const clicked = await page.evaluate((optionText) => {
    const btn = [...document.querySelectorAll('[role="listbox"] button')].find((b) =>
      (b.textContent || '').includes(optionText)
    )
    if (!btn) return false
    btn.click()
    return true
  }, optionText)
  if (!clicked) throw new Error(`option not found: ${optionText}`)
  await page.waitForTimeout(500)
  await dismiss(page)
}

async function expandMap(page) {
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll('button')].find((b) =>
      /Show map/i.test(b.textContent || '')
    )
    btn?.click()
  })
  await page.waitForTimeout(1400)
}

async function capture(browser, label, viewport) {
  const context = await browser.newContext({
    viewport,
    deviceScaleFactor: viewport.width < 500 ? 2 : 1
  })
  const page = await context.newPage()
  await setupQuote(page)
  await pickFromSearch(page, '-courses', 'Chaparral Golf Club')
  await pickFromSearch(page, '-hotel', 'Hotel Angela')
  await expandMap(page)
  await page.evaluate(() => {
    const el =
      document.querySelector('[aria-label="Trip map"]')?.closest('.overflow-hidden') ||
      document.getElementById('quote-form')
    el?.scrollIntoView({ block: 'center' })
  })
  await page.waitForTimeout(600)
  await dismiss(page)
  await page.screenshot({
    path: path.join(artifacts, `${label}-quote-drive-map.png`),
    fullPage: false
  })
  const box = await page.evaluate(() => {
    const map = document.querySelector('[aria-label="Trip map"]')?.closest('.overflow-hidden')
    if (!map) return null
    const r = map.getBoundingClientRect()
    return { x: r.x, y: r.y, width: r.width, height: r.height }
  })
  if (box && box.width > 40) {
    await page.screenshot({
      path: path.join(artifacts, `${label}-quote-drive-map-detail.png`),
      clip: {
        x: Math.max(0, box.x - 8),
        y: Math.max(0, box.y - 8),
        width: Math.min(viewport.width - 4, box.width + 16),
        height: Math.min(viewport.height - 4, box.height + 80)
      }
    })
  }
  await context.close()
}

async function main() {
  const browser = await chromium.launch({ headless: true })
  try {
    await capture(browser, 'quote-drive-desktop', { width: 1280, height: 900 })
    await capture(browser, 'quote-drive-mobile', { width: 390, height: 844 })
    console.log('Wrote quote-drive artifacts to', artifacts)
  } finally {
    await browser.close()
  }
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
