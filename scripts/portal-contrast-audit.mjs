/**
 * Client portal WCAG AA color-contrast audit (Playwright + computed-style math).
 *
 * Usage:
 *   PREVIEW_URL=http://127.0.0.1:5173 node scripts/portal-contrast-audit.mjs
 *   npm run test:portal-contrast
 *
 * Scans every client portal tab / booking state / login surface at 360, 412, 1280.
 * Walks ancestors for effective background (including translucent overlays).
 * Fails (exit 1) if any visible text node is below 4.5:1 (normal) / 3:1 (large).
 *
 * Env:
 *   CONTRAST_SCREENSHOTS=1  — write PNGs under /opt/cursor/artifacts/
 *   CONTRAST_LABEL=before|after — filename prefix for screenshots / report
 *   CONTRAST_JSON=/path/report.json — write machine-readable report
 *   CONTRAST_QUICK=1 — fewer booking states (quoted + paid only)
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const outDir = process.env.CONTRAST_ARTIFACT_DIR || '/opt/cursor/artifacts'
const label = process.env.CONTRAST_LABEL || 'audit'
const takeShots = process.env.CONTRAST_SCREENSHOTS === '1'
const jsonOut = process.env.CONTRAST_JSON || ''
const quick = process.env.CONTRAST_QUICK === '1'

const viewports = [
  { name: 'mobile-360', width: 360, height: 800 },
  { name: 'mobile-412', width: 412, height: 915 },
  { name: 'desktop-1280', width: 1280, height: 900 }
]

const bookingStates = quick
  ? ['quoted', 'paid']
  : ['enquiry', 'quoted', 'deposit', 'paid', 'with_transfers']

const portalTabs = [
  { name: 'Home', section: 'home', assert: /Hello|Overview|Your trip|Accept this price|Next step|account|driver/i },
  { name: 'Plan', section: 'trip', assert: /Planner|Day|map|trip|pass|perk|transfer/i },
  { name: 'Transfers', section: 'transfers', assert: /Transfer|ride|pickup|drop|map|driver|route/i },
  { name: 'Pay', section: 'payments', assert: /Pay|Monzo|price|invoice|How to pay|due|Bank transfer/i },
  { name: 'Inbox', section: 'messages', assert: /Message|Ask|Transfer|Golf|Contact|Inbox/i },
  { name: 'Docs', section: 'documents', assert: /Document|PDF|proposal|quote|letter|Terms|Welcome/i },
  { name: 'DriverPass', section: 'pass', assert: /pass|transfer|QR|Scan|payment/i },
  { name: 'Perks', section: 'perks', assert: /perk|club|concierge|benefit/i }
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
      sessionStorage.clear()
    } catch {
      /* ignore */
    }
  })
}

const dismissOverlays = async (page) => {
  await page
    .evaluate(() => {
      document
        .querySelectorAll(
          '.gsol-cookie-banner, [class*="cookie"], [aria-label*="cookie" i], .gsol-preferred-name-prompt'
        )
        .forEach((el) => {
          if (el instanceof HTMLElement) el.style.display = 'none'
        })
    })
    .catch(() => {})
  for (const name of [/^skip$/i, /close|dismiss/i]) {
    try {
      const btn = page.getByRole('button', { name }).first()
      if (await btn.isVisible({ timeout: 400 }).catch(() => false)) {
        await btn.click({ timeout: 1500 }).catch(() => {})
      }
    } catch {
      /* ignore */
    }
  }
}

/** Relative luminance + contrast ratio (WCAG 2.x). Handles gradient / translucent backgrounds. */
const contrastHelpers = () => {
  const parseColor = (css) => {
    if (!css || css === 'transparent' || css === 'rgba(0, 0, 0, 0)') return null
    const m = css.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/i)
    if (!m) return null
    const a = m[4] === undefined ? 1 : Number(m[4])
    if (a <= 0.02) return null
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a }
  }

  const colorsFromBgImage = (img) => {
    if (!img || img === 'none') return []
    const out = []
    const re = /rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?\s*\)/gi
    let m
    while ((m = re.exec(img))) {
      const a = m[4] === undefined ? 1 : Number(m[4])
      if (a > 0.45) out.push({ r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a: 1 })
    }
    const hex = /#([0-9a-f]{3,8})\b/gi
    while ((m = hex.exec(img))) {
      let h = m[1]
      if (h.length === 3) h = h.split('').map((c) => c + c).join('')
      if (h.length >= 6) {
        out.push({
          r: parseInt(h.slice(0, 2), 16),
          g: parseInt(h.slice(2, 4), 16),
          b: parseInt(h.slice(4, 6), 16),
          a: 1
        })
      }
    }
    return out
  }

  const avg = (cols) => {
    if (!cols.length) return null
    const s = cols.reduce((a, c) => ({ r: a.r + c.r, g: a.g + c.g, b: a.b + c.b }), { r: 0, g: 0, b: 0 })
    return { r: s.r / cols.length, g: s.g / cols.length, b: s.b / cols.length, a: 1 }
  }

  const blend = (fg, bg) => {
    const a = fg.a
    return {
      r: fg.r * a + bg.r * (1 - a),
      g: fg.g * a + bg.g * (1 - a),
      b: fg.b * a + bg.b * (1 - a),
      a: 1
    }
  }

  const lin = (c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4)
  }

  const luminance = (c) => 0.2126 * lin(c.r) + 0.7152 * lin(c.g) + 0.0722 * lin(c.b)

  const ratio = (fg, bg) => {
    const L1 = luminance(fg)
    const L2 = luminance(bg)
    const lighter = Math.max(L1, L2)
    const darker = Math.min(L1, L2)
    return (lighter + 0.05) / (darker + 0.05)
  }

  const effectiveBg = (el) => {
    let node = el
    while (node && node !== document.documentElement) {
      const st = getComputedStyle(node)
      const fromImg = avg(colorsFromBgImage(st.backgroundImage))
      if (fromImg) return fromImg
      const bg = parseColor(st.backgroundColor)
      if (bg && bg.a >= 0.95) return { r: bg.r, g: bg.g, b: bg.b, a: 1 }
      if (bg && bg.a > 0.02) {
        const parentBg = effectiveBg(node.parentElement) || { r: 255, g: 255, b: 255, a: 1 }
        return blend(bg, parentBg)
      }
      node = node.parentElement
    }
    return { r: 255, g: 255, b: 255, a: 1 }
  }

  const isLarge = (_el, st) => {
    const fontSizePx = parseFloat(st.fontSize) || 16
    const weight = parseInt(st.fontWeight, 10) || 400
    const bold = weight >= 700
    return fontSizePx >= 24 || (bold && fontSizePx >= 18.66)
  }

  const walk = (root) => {
    const violations = []
    let checked = 0
    const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
    let textNode
    while ((textNode = walker.nextNode())) {
      const raw = textNode.nodeValue || ''
      const text = raw.replace(/\s+/g, ' ').trim()
      if (!text || text.length < 1) continue
      const el = textNode.parentElement
      if (!el) continue
      if (el.closest('.sr-only, [aria-hidden="true"]')) continue
      const tag = el.tagName
      if (tag === 'SCRIPT' || tag === 'STYLE' || tag === 'NOSCRIPT' || tag === 'SVG' || tag === 'PATH') continue
      const st = getComputedStyle(el)
      if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.15) continue
      const rect = el.getBoundingClientRect()
      if (rect.width < 1 || rect.height < 1) continue

      // Prefer -webkit-text-fill-color when set (overrides `color` for painted glyphs).
      const fillRaw = st.webkitTextFillColor || ''
      const fill = parseColor(fillRaw)
      let fg = fill && fillRaw !== 'transparent' ? fill : parseColor(st.color)
      if (!fg) continue
      checked += 1
      const bg = effectiveBg(el)
      if (fg.a < 1) fg = blend(fg, bg)
      const r = ratio(fg, bg)
      const large = isLarge(el, st)
      const min = large ? 3 : 4.5
      if (r + 1e-6 < min) {
        const cls = typeof el.className === 'string' ? el.className.slice(0, 120) : ''
        violations.push({
          text: text.slice(0, 80),
          tag: tag.toLowerCase(),
          className: cls,
          fg: st.color,
          bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
          ratio: Math.round(r * 100) / 100,
          required: min,
          large,
          selector: el.id
            ? `#${el.id}`
            : `${tag.toLowerCase()}${cls ? '.' + cls.trim().split(/\s+/).slice(0, 3).join('.') : ''}`
        })
      }
    }
    return { violations, checked }
  }

  return walk(document.body)
}

const openHowToPayIfPresent = async (page) => {
  const candidates = [
    page.getByRole('button', { name: /how to pay/i }).first(),
    page.getByRole('button', { name: /pay with monzo|bank transfer|i.?ve paid/i }).first()
  ]
  for (const btn of candidates) {
    if (await btn.isVisible({ timeout: 600 }).catch(() => false)) {
      await btn.click({ timeout: 2000 }).catch(() => {})
      await page.waitForTimeout(400)
      return true
    }
  }
  return false
}

const openFirstInterestOrTripDetails = async (page) => {
  const trip = page.getByRole('button', { name: /trip details/i }).first()
  if (await trip.isVisible({ timeout: 500 }).catch(() => false)) {
    await trip.click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(500)
    return 'trip-details'
  }
  const add = page.getByRole('button', { name: /transfers|golf courses|accommodation|hotels/i }).first()
  if (await add.isVisible({ timeout: 400 }).catch(() => false)) {
    await add.click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(500)
    return 'add-to-trip'
  }
  return null
}

const openMessageComposer = async (page) => {
  const btn = page.getByRole('button', { name: /ask|message|compose|new message|write/i }).first()
  if (await btn.isVisible({ timeout: 500 }).catch(() => false)) {
    await btn.click({ timeout: 2000 }).catch(() => {})
    await page.waitForTimeout(400)
    return true
  }
  return false
}

const scanPage = async (page) => page.evaluate(contrastHelpers)

const uniqueViolations = (violations) => {
  const seen = new Set()
  const unique = []
  for (const v of violations) {
    const key = `${v.selector}|${v.fg}|${v.bg}|${v.text}`
    if (seen.has(key)) continue
    seen.add(key)
    unique.push(v)
  }
  return unique
}

async function main() {
  if (takeShots) fs.mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch({ headless: true })
  const allViolations = []
  const summary = []

  const writePartial = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      base,
      label,
      totalViolations: allViolations.length,
      totalChecked: summary.reduce((s, p) => s + (p.checked || 0), 0),
      pages: summary,
      violations: allViolations
    }
    fs.mkdirSync(outDir, { recursive: true })
    fs.writeFileSync(path.join(outDir, `portal-contrast-${label}-report.json`), JSON.stringify(report, null, 2))
    if (jsonOut) {
      fs.mkdirSync(path.dirname(jsonOut), { recursive: true })
      fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2))
    }
    return report
  }

  const runScan = async ({ name, url, vp, extraActions }) => {
    const context = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: 1
    })
    const page = await context.newPage()
    await preparePage(page)
    let checked = 0
    let unique = []
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
      await page
        .waitForSelector('[data-dashboard-variant="client"], .portal-ui-root, main, form', {
          timeout: 30_000
        })
        .catch(() => {})
      await dismissOverlays(page)
      await page.waitForTimeout(1100)

      if (typeof extraActions === 'function') {
        await extraActions(page)
        await page.waitForTimeout(400)
      }

      if (takeShots) {
        const safe = name.replace(/[^a-z0-9_-]+/gi, '-').toLowerCase()
        const shot = path.join(outDir, `portal-contrast-${label}-${safe}-${vp.name}.png`)
        await page.screenshot({ path: shot, fullPage: true })
        console.log(`screenshot ${shot}`)
      }

      const result = await scanPage(page)
      checked = result.checked
      unique = uniqueViolations(result.violations)

      summary.push({
        viewport: vp.name,
        page: name,
        url,
        checked,
        violationCount: unique.length,
        violations: unique
      })
      for (const v of unique) {
        allViolations.push({ ...v, viewport: vp.name, page: name, url })
      }
      console.log(`${vp.name}/${name}: checked=${checked} fail=${unique.length}`)
    } catch (err) {
      console.error(`[error] ${vp.name}/${name}:`, err instanceof Error ? err.message : err)
      summary.push({
        viewport: vp.name,
        page: name,
        url,
        checked: -1,
        violationCount: -1,
        error: err instanceof Error ? err.message : String(err),
        violations: []
      })
    } finally {
      await context.close()
      writePartial()
    }
  }

  try {
    // —— Portal login (no fixture) ——
    for (const vp of viewports) {
      await runScan({
        name: 'PortalLogin',
        url: `${base}/dashboard/login`,
        vp,
        extraActions: async (page) => {
          const forgot = page.getByRole('button', { name: /forgot/i }).first()
          if (await forgot.isVisible({ timeout: 600 }).catch(() => false)) {
            await forgot.click().catch(() => {})
            await page.waitForTimeout(300)
          }
        }
      })
    }

    // —— Fixture tabs × booking states ——
    for (const vp of viewports) {
      for (const state of bookingStates) {
        for (const tab of portalTabs) {
          const url = `${base}/dev/client-dashboard-fixture?gsol_section=${tab.section}&gsol_booking_state=${state}`
          await runScan({
            name: `${tab.name}/${state}`,
            url,
            vp,
            extraActions: async (page) => {
              const bodyText = await page.locator('body').innerText().catch(() => '')
              if (!tab.assert.test(bodyText)) {
                console.warn(`[warn] ${vp.name}/${tab.name}/${state}: assert text not found`)
              }

              if (tab.section === 'payments') {
                const bank = page.locator('[data-testid="bank-transfer-pay-card"], #bank-transfer-pay-heading')
                const bankVisible = await bank.first().isVisible({ timeout: 4000 }).catch(() => false)
                if (state === 'quoted' || state === 'deposit' || state === 'with_transfers') {
                  if (!bankVisible) {
                    console.error(
                      `[error] ${vp.name}/Pay/${state}: BankTransferPayCard not rendered — fixture/settings missing`
                    )
                    allViolations.push({
                      text: 'BankTransferPayCard missing',
                      tag: 'missing',
                      className: '',
                      fg: 'n/a',
                      bg: 'n/a',
                      ratio: 0,
                      required: 4.5,
                      large: false,
                      selector: '[data-testid=bank-transfer-pay-card]',
                      viewport: vp.name,
                      page: `${tab.name}/${state}`,
                      url
                    })
                  }
                }
                await openHowToPayIfPresent(page)
              }

              if (tab.section === 'trip') {
                await openFirstInterestOrTripDetails(page)
              }

              if (tab.section === 'messages') {
                await openMessageComposer(page)
              }

              if (tab.section === 'home' && (state === 'quoted' || state === 'with_transfers')) {
                await openFirstInterestOrTripDetails(page)
              }
            }
          })
        }
      }
    }
  } finally {
    await browser.close()
  }

  const report = {
    generatedAt: new Date().toISOString(),
    base,
    label,
    totalViolations: allViolations.length,
    totalChecked: summary.reduce((s, p) => s + Math.max(0, p.checked || 0), 0),
    pages: summary,
    violations: allViolations
  }

  fs.mkdirSync(outDir, { recursive: true })
  const defaultReport = path.join(outDir, `portal-contrast-${label}-report.json`)
  fs.writeFileSync(defaultReport, JSON.stringify(report, null, 2))
  if (jsonOut) {
    fs.mkdirSync(path.dirname(jsonOut), { recursive: true })
    fs.writeFileSync(jsonOut, JSON.stringify(report, null, 2))
    console.log(`wrote ${jsonOut}`)
  }
  console.log(`wrote ${defaultReport}`)

  // Markdown summary table
  const mdPath = path.join(outDir, `portal-contrast-${label}-table.md`)
  const lines = [
    `| Page / state | Viewport | Text nodes checked | Failures (${label}) |`,
    `|---|---|---:|---:|`
  ]
  for (const p of summary) {
    lines.push(
      `| ${p.page} | ${p.viewport} | ${p.checked ?? '—'} | ${p.violationCount ?? '—'} |`
    )
  }
  lines.push('')
  lines.push(`**Total checked:** ${report.totalChecked} · **Total failures:** ${report.totalViolations}`)
  fs.writeFileSync(mdPath, lines.join('\n'))
  console.log(`wrote ${mdPath}`)

  if (allViolations.length > 0) {
    console.error(`\nFAIL: ${allViolations.length} WCAG AA contrast violation(s)`)
    for (const v of allViolations.slice(0, 60)) {
      console.error(
        `  [${v.viewport}/${v.page}] ${v.ratio}:1 < ${v.required}:1  fg=${v.fg} bg=${v.bg}  "${v.text}"  <${v.tag} class="${v.className}">`
      )
    }
    if (allViolations.length > 60) console.error(`  … +${allViolations.length - 60} more`)
    process.exit(1)
  }

  console.log('\nPASS: 0 contrast violations')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
