/**
 * Sitewide color-contrast audit (axe-core) for Christmas theme QA.
 * Usage: PREVIEW_URL=http://127.0.0.1:5173 CONTRAST_LABEL=before node scripts/christmas-contrast-axe-audit.mjs
 */
import { chromium } from 'playwright'
import AxeBuilder from '@axe-core/playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const label = process.env.CONTRAST_LABEL || 'audit'
const outDir = process.env.CONTRAST_ARTIFACT_DIR || '/opt/cursor/artifacts'
const takeShots = process.env.CONTRAST_SCREENSHOTS !== '0'
const openMenus = process.env.CONTRAST_OPEN_MENUS !== '0'

fs.mkdirSync(outDir, { recursive: true })

const viewports = [
  { name: '1440', width: 1440, height: 900, dpr: 1 },
  { name: '412', width: 412, height: 915, dpr: 2 }
]

const routes = [
  ['home', '/'],
  ['plan-your-trip', '/plan-your-trip'],
  ['bundles', '/bundles'],
  ['quote', '/quote'],
  ['contact', '/contact'],
  ['golf-courses', '/golf-courses'],
  ['hotels', '/hotels'],
  ['services-transport', '/services/transport'],
  ['trip-map', '/trip-map'],
  ['compare', '/compare'],
  ['trip-stories', '/trip-stories'],
  ['society-organisers', '/society-organisers'],
  ['leave-a-review', '/leave-a-review'],
  ['login', '/login'],
  ['portal-login', '/portal'],
  ['admin-login', '/admin/login'],
  // alias covered by login variants when /login redirects
  ['client-dashboard', '/dev/client-dashboard-fixture?gsol_section=home'],
  ['client-transfers', '/dev/client-dashboard-fixture?gsol_section=transfers'],
  ['client-messages', '/dev/client-dashboard-fixture?gsol_section=messages'],
  ['admin-dashboard', '/dev/admin-dashboard-fixture']
]

async function prep(page) {
  await page.addInitScript(() => {
    localStorage.setItem('gsol-christmas-theme', 'on')
    localStorage.setItem(
      'gsol-cookie-consent',
      JSON.stringify({
        necessary: true,
        analytics: false,
        marketing: false,
        version: 2,
        decidedAt: new Date().toISOString(),
        choice: 'reject'
      })
    )
    localStorage.setItem('gsol-preferred-first-name-v1', 'Thomas')
    localStorage.setItem(
      'gsol-preferred-first-name-skip-v1',
      JSON.stringify({ skippedAt: new Date().toISOString() })
    )
  })
}

async function hideCookies(page) {
  await page.evaluate(() => {
    document.documentElement.classList.add('gsol-christmas')
    for (const el of document.querySelectorAll(
      '.gsol-cookie-banner, [class*="cookie"], [id*="cookie"]'
    )) {
      if (el instanceof HTMLElement) el.style.setProperty('display', 'none', 'important')
    }
  })
}

async function maybeOpenMobileMenu(page, vp) {
  if (!openMenus || vp.width > 900) return false
  const btn = page.locator('button[aria-label*="menu" i], button[aria-controls*="menu" i], .ge-navbar button').filter({ has: page.locator('svg') }).first()
  try {
    if (await btn.isVisible({ timeout: 800 })) {
      await btn.click({ timeout: 1500 })
      await page.waitForTimeout(400)
      return true
    }
  } catch {
    /* ignore */
  }
  return false
}

async function maybeShowCaptain(page) {
  // Prefer showing Captain card for contrast (override skip)
  await page.evaluate(() => {
    try {
      localStorage.removeItem('gsol-preferred-first-name-skip-v1')
    } catch {
      /* ignore */
    }
  })
}

function summarizeViolations(results) {
  const contrast = (results.violations || []).filter((v) => v.id === 'color-contrast')
  const nodes = []
  for (const v of contrast) {
    for (const n of v.nodes || []) {
      nodes.push({
        id: v.id,
        impact: n.impact || v.impact,
        target: (n.target || []).join(' '),
        html: (n.html || '').slice(0, 220),
        failureSummary: n.failureSummary || '',
        message: (n.any?.[0]?.message || n.all?.[0]?.message || '').slice(0, 280)
      })
    }
  }
  return nodes
}

const all = []
const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage'] })

for (const vp of viewports) {
  for (const [name, route] of routes) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.dpr
    })
    const page = await ctx.newPage()
    await prep(page)
    const url = `${base}${route}`
    try {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 25000 })
      await page.waitForTimeout(1800)
      // Some auth routes may soft-navigate once; settle before axe
      await page.waitForLoadState('networkidle', { timeout: 8000 }).catch(() => {})
      await hideCookies(page)
      if (name === 'home') {
        await maybeShowCaptain(page)
        // Reload captain if present after clearing skip — keep current page state
        await page.evaluate(() => {
          const cap = document.querySelector('.gsol-preferred-name-prompt, [data-captain-planner-cta]')
          if (cap instanceof HTMLElement) cap.style.removeProperty('display')
        })
      }
      const menuOpen = await maybeOpenMobileMenu(page, vp)

      const results = await new AxeBuilder({ page })
        .withTags(['wcag2aa', 'wcag21aa'])
        .options({ runOnly: { type: 'rule', values: ['color-contrast'] } })
        .analyze()

      const nodes = summarizeViolations(results)
      const entry = {
        route: name,
        path: route,
        viewport: vp.name,
        menuOpen,
        violationCount: nodes.length,
        nodes
      }
      all.push(entry)
      console.log(`${label} ${vp.name} ${name}: ${nodes.length} contrast nodes`)

      if (takeShots) {
        const shot = path.join(outDir, `contrast-${label}-${name}-${vp.name}.png`)
        await page.screenshot({ path: shot, fullPage: false })
        if (menuOpen) {
          await page.screenshot({
            path: path.join(outDir, `contrast-${label}-${name}-menu-${vp.name}.png`),
            fullPage: false
          })
        }
        // Footer crop when present
        const footer = page.locator('footer').first()
        if (await footer.count()) {
          await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
          await page.waitForTimeout(250)
          try {
            await footer.scrollIntoViewIfNeeded()
            await page.waitForTimeout(200)
            await page.screenshot({
              path: path.join(outDir, `contrast-${label}-${name}-footer-${vp.name}.png`),
              fullPage: false
            })
          } catch {
            /* ignore */
          }
        }
      }
    } catch (err) {
      console.error(`FAIL ${vp.name} ${name}`, err.message)
      all.push({
        route: name,
        path: route,
        viewport: vp.name,
        error: String(err.message || err),
        violationCount: -1,
        nodes: []
      })
    }
    await ctx.close()
  }
}

await browser.close()

const flat = all.flatMap((e) =>
  (e.nodes || []).map((n) => ({
    route: e.route,
    viewport: e.viewport,
    target: n.target,
    html: n.html,
    message: n.message,
    failureSummary: n.failureSummary
  }))
)

// Aggregate by target fingerprint
const byKey = new Map()
for (const f of flat) {
  const key = `${f.route}|${f.target}|${f.message.slice(0, 80)}`
  if (!byKey.has(key)) byKey.set(key, { ...f, count: 0 })
  byKey.get(key).count += 1
}

const report = {
  label,
  generatedAt: new Date().toISOString(),
  totals: {
    pagesScanned: all.filter((a) => !a.error).length,
    pagesWithErrors: all.filter((a) => a.error).length,
    contrastNodes: flat.length,
    uniqueFingerprints: byKey.size
  },
  pages: all,
  unique: [...byKey.values()].sort((a, b) => b.count - a.count)
}

const jsonPath = path.join(outDir, `contrast-axe-${label}.json`)
fs.writeFileSync(jsonPath, JSON.stringify(report, null, 2))
const mdPath = path.join(outDir, `contrast-axe-${label}.md`)
const lines = [
  `# Contrast axe report (${label})`,
  '',
  `Pages scanned: ${report.totals.pagesScanned}`,
  `Contrast nodes: ${report.totals.contrastNodes}`,
  `Unique fingerprints: ${report.totals.uniqueFingerprints}`,
  '',
  '## Top issues',
  ...report.unique.slice(0, 80).map(
    (u, i) =>
      `${i + 1}. **${u.route}@${u.viewport}** \`${u.target}\` ×${u.count}\n   ${u.message || u.failureSummary}\n   \`${u.html.replace(/\n/g, ' ')}\``
  )
]
fs.writeFileSync(mdPath, lines.join('\n'))
console.log('wrote', jsonPath)
console.log('wrote', mdPath)
console.log(JSON.stringify(report.totals, null, 2))
process.exit(flat.length > 0 ? 1 : 0)
