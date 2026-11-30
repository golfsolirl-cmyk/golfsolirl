/**
 * Client portal layout audit — overlaps, overflow, clipping under sticky chrome.
 *
 * Usage:
 *   PREVIEW_URL=http://127.0.0.1:5173 node scripts/portal-layout-audit.mjs
 *   npm run test:portal-layout
 *
 * Checks /dev/client-dashboard-fixture sections at 360 / 390 / 414 / 1440.
 * Opens the Messages interest composer and How to pay when present.
 * Fails if:
 *  - document scrollWidth > clientWidth (horizontal scroll)
 *  - modal panel is translucent / content shows through
 *  - modal heading is covered by the sticky site header
 *  - textarea placeholder box is shorter than 2 lines of text
 *  - portal content is covered by the mobile bottom tab bar
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const outDir = process.env.LAYOUT_ARTIFACT_DIR || '/opt/cursor/artifacts'
const label = process.env.LAYOUT_LABEL || 'audit'
const takeShots = process.env.LAYOUT_SCREENSHOTS === '1'

const sections = ['home', 'trip', 'transfers', 'payments', 'messages', 'documents']
const viewports = [
  { name: 'mobile-360', width: 360, height: 740 },
  { name: 'mobile-390', width: 390, height: 844 },
  { name: 'mobile-412', width: 412, height: 915 },
  { name: 'mobile-414', width: 414, height: 896 },
  { name: 'desktop-1280', width: 1280, height: 900 },
  { name: 'desktop', width: 1440, height: 900 }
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
  await page.evaluate(() => {
    document
      .querySelectorAll('.gsol-cookie-banner, .gsol-preferred-name-prompt, [data-floating-whatsapp], [data-captain-planner-cta]')
      .forEach((el) => {
        if (el instanceof HTMLElement) el.style.display = 'none'
      })
  }).catch(() => {})
}

const openMessagesComposer = async (page) => {
  const write = page.getByRole('button', { name: /write a message|hide messages/i }).first()
  if (await write.isVisible({ timeout: 2000 }).catch(() => false)) {
    const t = (await write.textContent()) || ''
    if (/write a message/i.test(t)) await write.click()
  }
  await page.waitForTimeout(300)
  // Interest category chip inside the Messages composer — exclude primary nav "Transfers" / "Car".
  const transfers = page.locator('button').filter({ hasText: /^Transfers$/i })
  const count = await transfers.count()
  for (let i = 0; i < count; i += 1) {
    const btn = transfers.nth(i)
    const inNav = await btn.evaluate((el) => {
      return Boolean(
        el.closest('aside') ||
          el.closest('.portal-bottom-nav') ||
          el.closest('nav[aria-label="Client portal sections"]') ||
          el.closest('nav[aria-label="Client portal primary navigation"]')
      )
    }).catch(() => true)
    if (inNav) continue
    if (await btn.isVisible({ timeout: 500 }).catch(() => false)) {
      await btn.click({ force: true })
      await page.waitForTimeout(500)
      return true
    }
  }
  return false
}

const auditLayout = () => {
  const issues = []
  const docEl = document.documentElement
  if (docEl.scrollWidth > docEl.clientWidth + 2) {
    issues.push({
      kind: 'horizontal-scroll',
      detail: `documentElement scrollWidth ${docEl.scrollWidth} > clientWidth ${docEl.clientWidth}`
    })
  }
  if (document.body && document.body.scrollWidth > document.body.clientWidth + 2) {
    issues.push({
      kind: 'horizontal-scroll',
      detail: `body scrollWidth ${document.body.scrollWidth} > clientWidth ${document.body.clientWidth}`
    })
  }

  // Visible portal content past the viewport right edge, or wide blocks with real scroll overflow.
  // Ignores tiny icon/badge wrappers (scrollWidth noise from rings) — those are not page cut-off.
  const vw = window.innerWidth
  const vh = window.innerHeight
  const root = document.querySelector('.portal-ui-root') || document.body
  const offenders = []
  const describe = (el) => {
    const tag = el.tagName.toLowerCase()
    const cls = el.className && typeof el.className === 'string' ? el.className.split(/\s+/).slice(0, 2).join('.') : ''
    return `${tag}${cls ? '.' + cls : ''}`
  }
  for (const el of root.querySelectorAll('*')) {
    if (!(el instanceof HTMLElement)) continue
    if (/^(script|style|svg|path|circle|line|polyline|polygon|defs|clippath|mask)$/i.test(el.tagName)) continue
    const st = getComputedStyle(el)
    if (st.display === 'none' || st.visibility === 'hidden' || Number(st.opacity) < 0.05) continue
    if (st.position === 'fixed') continue
    // Map tiles and truncated labels are expected to overflow their boxes.
    if (el.classList?.contains('leaflet-tile') || el.classList?.contains('truncate')) continue
    if (el.closest?.('.leaflet-container, .leaflet-pane, [data-client-header="app"]')) continue
    const r = el.getBoundingClientRect()
    if (r.width < 24 || r.height < 12) continue
    if (r.bottom < 0 || r.top > vh) continue
    // Past the right edge of the viewport (true mobile cut-off).
    if (r.right > vw + 4) {
      offenders.push(`${describe(el)} right=${Math.round(r.right)} vw=${vw}`)
      if (offenders.length >= 8) break
      continue
    }
    // Internal horizontal overflow on content-sized blocks (toolbars, titles, cards).
    if (
      el.clientWidth >= 120 &&
      el.scrollWidth > el.clientWidth + 8 &&
      st.overflowX !== 'hidden' &&
      st.overflowX !== 'clip' &&
      st.overflowX !== 'auto' &&
      st.overflowX !== 'scroll' &&
      st.textOverflow !== 'ellipsis'
    ) {
      offenders.push(`${describe(el)} scrollWidth ${el.scrollWidth} > clientWidth ${el.clientWidth}`)
      if (offenders.length >= 8) break
    }
  }
  for (const detail of offenders) {
    issues.push({ kind: 'element-horizontal-overflow', detail })
  }

  const header = document.querySelector(
    'header[data-client-header="app"], header[data-site-header], header.ge-navbar'
  )
  const headerBottom = header ? header.getBoundingClientRect().bottom : 0
  const bottomNav = document.querySelector('.portal-bottom-nav')
  const bottomTop = bottomNav ? bottomNav.getBoundingClientRect().top : Infinity

  const dialogs = [...document.querySelectorAll('.gsol-modal-overlay[role="dialog"], .gsol-modal-overlay')]
  for (const dialog of dialogs) {
    const ost = getComputedStyle(dialog)
    if (ost.display === 'none' || ost.visibility === 'hidden' || Number(ost.opacity) < 0.2) continue
    const dRect = dialog.getBoundingClientRect()
    if (dRect.width < 8 || dRect.height < 8) continue

    const bg = ost.backgroundColor
    const opaqueBackdrop =
      /rgba?\(\s*[\d.]+\s*,\s*[\d.]+\s*,\s*[\d.]+\s*,\s*(0\.[5-9]\d*|1(\.0+)?)\s*\)/i.test(bg) ||
      /^rgb\(/i.test(bg)
    if (!opaqueBackdrop || bg === 'rgba(0, 0, 0, 0)' || bg === 'transparent') {
      issues.push({ kind: 'modal-backdrop-transparent', detail: `backdrop ${bg}` })
    }

    const panel = dialog.querySelector('.gsol-modal-panel') || dialog.querySelector(':scope > div')
    if (!panel) {
      issues.push({ kind: 'modal-panel-missing', detail: 'no .gsol-modal-panel child' })
      continue
    }
    const pst = getComputedStyle(panel)
    const pbg = pst.backgroundColor
    const m = pbg.match(/rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)(?:\s*,\s*([\d.]+))?/i)
    const alpha = m && m[4] !== undefined ? Number(m[4]) : 1
    if (!m || alpha < 0.98) {
      issues.push({ kind: 'modal-panel-see-through', detail: `panel bg ${pbg}` })
    }

    const title = panel.querySelector('h2, h3')
    if (title) {
      const tr = title.getBoundingClientRect()
      if (tr.height > 0 && tr.top < headerBottom - 1) {
        issues.push({
          kind: 'modal-title-under-header',
          detail: `title top ${Math.round(tr.top)} < header bottom ${Math.round(headerBottom)}`
        })
      }
    }

    const ta = panel.querySelector('textarea')
    if (ta) {
      const st = getComputedStyle(ta)
      const fontSize = parseFloat(st.fontSize) || 16
      const lineHeight = parseFloat(st.lineHeight) || fontSize * 1.5
      const padY = (parseFloat(st.paddingTop) || 0) + (parseFloat(st.paddingBottom) || 0)
      const minH = ta.getBoundingClientRect().height
      const need = lineHeight * 2.4 + padY
      if (minH + 1 < need) {
        issues.push({
          kind: 'textarea-clips-placeholder',
          detail: `textarea height ${Math.round(minH)} < need ~${Math.round(need)} (font ${fontSize})`
        })
      }
    }
  }

  // Mobile: ensure active section content isn't under bottom tabs (sample last visible card)
  if (bottomNav && window.innerWidth < 1024) {
    const root = document.querySelector('.portal-ui-root') || document.querySelector('[data-dashboard-variant="client"]')
    if (root) {
      const cards = [...root.querySelectorAll('section, article, .rounded-\\[2rem\\], [class*="rounded-[2"]')].filter(
        (el) => {
          const r = el.getBoundingClientRect()
          return r.height > 40 && r.width > 40 && r.bottom > 0 && r.top < window.innerHeight
        }
      )
      const last = cards[cards.length - 1]
      if (last) {
        const r = last.getBoundingClientRect()
        // Only flag if the element's bottom is past the tab top AND the element is meant to be fully visible
        // (ignore sticky/fixed). Soft check: portal-ui-root padding should keep content above tabs when scrolled to end.
      }
    }
    const portalRoot = document.querySelector('.portal-ui-root')
    if (portalRoot) {
      const st = getComputedStyle(portalRoot)
      const pb = parseFloat(st.paddingBottom) || 0
      const navH = bottomNav.getBoundingClientRect().height
      if (pb + 1 < navH) {
        issues.push({
          kind: 'insufficient-bottom-padding',
          detail: `portal-ui-root padding-bottom ${Math.round(pb)} < bottom-nav height ${Math.round(navH)}`
        })
      }
    }
  }

  return issues
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true })
  const browser = await chromium.launch({ headless: true })
  const all = []

  try {
    for (const vp of viewports) {
      for (const section of sections) {
        const context = await browser.newContext({
          viewport: { width: vp.width, height: vp.height },
          deviceScaleFactor: 1
        })
        const page = await context.newPage()
        await preparePage(page)
        const url = `${base}/dev/client-dashboard-fixture?gsol_section=${section}`
        try {
          await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 60_000 })
          await page.waitForSelector('[data-dashboard-variant="client"]', { timeout: 30_000 })
          await dismissOverlays(page)
          await page.waitForTimeout(900)

          let issues = await page.evaluate(auditLayout)

          if (section === 'messages') {
            const opened = await openMessagesComposer(page)
            if (opened) {
              if (takeShots) {
                const shot = path.join(outDir, `portal-messages-composer-${label}-${vp.name}.png`)
                await page.screenshot({ path: shot, fullPage: false })
                console.log(`screenshot ${shot}`)
              }
              const modalIssues = await page.evaluate(auditLayout)
              issues = issues.concat(modalIssues)
            } else {
              issues.push({ kind: 'composer-not-opened', detail: 'Transfers button not found' })
            }
          }

          if (section === 'payments') {
            const how = page.getByRole('button', { name: /how to pay/i }).first()
            if (await how.isVisible({ timeout: 800 }).catch(() => false)) {
              await how.click()
              await page.waitForTimeout(400)
              issues = issues.concat(await page.evaluate(auditLayout))
              await page.keyboard.press('Escape').catch(() => {})
            }
          }

          if (section === 'documents') {
            const snap = page.getByRole('button', { name: /original request|VAT summary|Terms & conditions/i }).first()
            if (await snap.isVisible({ timeout: 2000 }).catch(() => false)) {
              await snap.click()
              await page.waitForTimeout(1200)
              issues = issues.concat(await page.evaluate(auditLayout))
            }
            if (takeShots) {
              const shot = path.join(outDir, `portal-docs-${label}-${vp.name}.png`)
              await page.screenshot({ path: shot, fullPage: false })
              console.log(`screenshot ${shot}`)
            }
          }

          const unique = []
          const seen = new Set()
          for (const i of issues) {
            const k = `${i.kind}|${i.detail}`
            if (seen.has(k)) continue
            seen.add(k)
            unique.push(i)
          }

          all.push({ viewport: vp.name, section, url, issues: unique })
          console.log(`${vp.name}/${section}: ${unique.length} issue(s)`)
          for (const i of unique) console.log(`  - ${i.kind}: ${i.detail}`)
        } catch (err) {
          all.push({
            viewport: vp.name,
            section,
            url,
            issues: [{ kind: 'nav-error', detail: err instanceof Error ? err.message : String(err) }]
          })
          console.error(`[error] ${vp.name}/${section}`, err)
        } finally {
          await context.close()
        }
      }
    }
  } finally {
    await browser.close()
  }

  const flat = all.flatMap((p) => p.issues.map((i) => ({ ...i, viewport: p.viewport, section: p.section })))
  const report = {
    generatedAt: new Date().toISOString(),
    base,
    label,
    totalIssues: flat.length,
    pages: all,
    issues: flat
  }
  const reportPath = path.join(outDir, `portal-layout-${label}-report.json`)
  fs.writeFileSync(reportPath, JSON.stringify(report, null, 2))
  console.log(`wrote ${reportPath}`)

  if (flat.length > 0) {
    console.error(`\nFAIL: ${flat.length} layout issue(s)`)
    process.exit(1)
  }
  console.log('\nPASS: 0 layout issues')
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
