/**
 * Footer text/icon contrast scan via getComputedStyle.
 * Usage: CONTRAST_LABEL=before node scripts/footer-contrast-scan.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:5173'
const label = process.env.CONTRAST_LABEL || 'audit'
const outDir = process.env.CONTRAST_ARTIFACT_DIR || '/opt/cursor/artifacts'
fs.mkdirSync(outDir, { recursive: true })

const routes = [
  ['home', '/'],
  ['bundles', '/bundles'],
  ['contact', '/contact'],
  ['plan-your-trip', '/plan-your-trip'],
  ['client-dashboard', '/dev/client-dashboard-fixture?gsol_section=home'],
  ['admin-dashboard', '/dev/admin-dashboard-fixture']
]

const viewports = [
  { name: '1440', width: 1440, height: 900, dpr: 1 },
  { name: '412', width: 412, height: 915, dpr: 2 }
]

function contrastHelpersSource() {
  return `
  const parse = (css) => {
    if (!css || css === 'transparent' || css === 'rgba(0, 0, 0, 0)') return null
    const m = String(css).match(/rgba?\\(\\s*([\\d.]+)\\s*,\\s*([\\d.]+)\\s*,\\s*([\\d.]+)(?:\\s*,\\s*([\\d.]+))?\\s*\\)/i)
    if (!m) return null
    const a = m[4] === undefined ? 1 : Number(m[4])
    if (a <= 0.02) return null
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]), a }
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
  const lum = (c) => {
    const f = (v) => {
      v /= 255
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4)
    }
    return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b)
  }
  const ratio = (a, b) => {
    const L1 = lum(a), L2 = lum(b)
    const hi = Math.max(L1, L2), lo = Math.min(L1, L2)
    return (hi + 0.05) / (lo + 0.05)
  }
  const effectiveBg = (el) => {
    let n = el
    let acc = null
    while (n && n !== document.documentElement) {
      const s = getComputedStyle(n)
      const bg = parse(s.backgroundColor)
      if (bg) {
        acc = acc ? blend(acc, bg) : bg
        if (acc.a >= 0.95) return { ...acc, a: 1 }
      }
      // also check background-image solid-ish via backgroundColor only
      n = n.parentElement
    }
    return acc ? { ...acc, a: 1 } : { r: 11, g: 77, b: 59, a: 1 }
  }
  const hex = (c) => '#' + [c.r,c.g,c.b].map(v => Math.round(v).toString(16).padStart(2,'0')).join('')
  `
}

const browser = await chromium.launch({ headless: true, args: ['--disable-dev-shm-usage'] })
const allFails = []
const allRows = []

for (const vp of viewports) {
  for (const [name, route] of routes) {
    const ctx = await browser.newContext({
      viewport: { width: vp.width, height: vp.height },
      deviceScaleFactor: vp.dpr
    })
    const page = await ctx.newPage()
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
    try {
      await page.goto(`${base}${route}`, { waitUntil: 'commit', timeout: 25000 })
      await page.waitForTimeout(2000)
      await page.evaluate(() => {
        document.documentElement.classList.add('gsol-christmas')
        for (const el of document.querySelectorAll('[class*="cookie"]')) {
          if (el instanceof HTMLElement) el.style.setProperty('display', 'none', 'important')
        }
      })

      const footer = page.locator('footer').first()
      if (!(await footer.count())) {
        console.log(`${label} ${vp.name} ${name}: NO FOOTER`)
        await ctx.close()
        continue
      }
      await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight))
      await page.waitForTimeout(300)
      await footer.scrollIntoViewIfNeeded()
      await page.waitForTimeout(400)

      const report = await page.evaluate((helpers) => {
        // eslint-disable-next-line no-new-func
        eval(helpers)
        const footer = document.querySelector('footer')
        if (!footer) return { fails: [], rows: [], count: 0 }
        const nodes = []
        const walk = (root) => {
          const tw = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT)
          let n
          while ((n = tw.nextNode())) {
            const el = n
            const tag = el.tagName.toLowerCase()
            if (['script', 'style', 'noscript', 'br', 'hr', 'img', 'picture', 'source', 'path'].includes(tag)) continue
            const s = getComputedStyle(el)
            if (s.display === 'none' || s.visibility === 'hidden' || Number(s.opacity) < 0.05) continue
            const r = el.getBoundingClientRect()
            if (r.width < 1 || r.height < 1) continue

            // text-bearing or icon-ish
            const text = (el.childNodes.length === 1 && el.childNodes[0].nodeType === 3
              ? el.textContent
              : [...el.childNodes].filter((c) => c.nodeType === 3).map((c) => c.textContent).join('')
            )?.replace(/\s+/g, ' ').trim() || ''
            const isSvg = tag === 'svg' || el.closest('svg') === el
            const hasIconClass = /lucide|icon|svg/i.test(el.className?.toString?.() || '')
            const isLinkOrBtn = tag === 'a' || tag === 'button'
            if (!text && !isSvg && !hasIconClass && !isLinkOrBtn) continue
            // skip containers with only nested text (prefer leaves)
            if (text && el.children.length > 0 && !isLinkOrBtn && tag !== 'p' && tag !== 'span' && tag !== 'li' && tag !== 'address' && tag !== 'label') {
              // still include headings-like short containers
              if (!(tag === 'h1' || tag === 'h2' || tag === 'h3' || tag === 'h4' || tag === 'legend')) continue
            }

            const color = parse(s.color) || parse(s.fill) || parse(s.webkitTextFillColor)
            if (!color) continue
            let bg = effectiveBg(el)
            // If fill is used on svg, treat color as fill
            const fill = parse(s.fill)
            const fg = fill && tag === 'svg' ? fill : color
            // blend fg alpha onto bg for ratio of text paint
            const fgSolid = fg.a < 0.99 ? blend(fg, bg) : { ...fg, a: 1 }
            const cr = ratio(fgSolid, bg)
            const fontSize = parseFloat(s.fontSize) || 0
            const bold = (parseInt(s.fontWeight, 10) || 400) >= 700
            const large = fontSize >= 24 || (fontSize >= 18.66 && bold)
            const need = large ? 3 : 4.5
            const row = {
              tag,
              text: (text || (isSvg ? '[svg]' : el.getAttribute('aria-label') || '')).slice(0, 80),
              className: String(el.className || '').slice(0, 120),
              color: hex(fgSolid),
              bg: hex(bg),
              ratio: Number(cr.toFixed(2)),
              need,
              fail: cr + 1e-6 < need,
              fill: s.fill,
              webkitFill: s.webkitTextFillColor
            }
            nodes.push(row)
          }
        }
        walk(footer)
        // also captain / wa floating near footer
        for (const sel of ['.gsol-preferred-name-prompt', '[data-captain-planner-cta]', '[data-gsol-captain-cta]', 'a[href*="wa.me"]']) {
          document.querySelectorAll(sel).forEach((el) => {
            if (!(el instanceof HTMLElement)) return
            const s = getComputedStyle(el)
            const color = parse(s.color)
            if (!color) return
            const bg = effectiveBg(el)
            const fgSolid = color.a < 0.99 ? blend(color, bg) : { ...color, a: 1 }
            const cr = ratio(fgSolid, bg)
            nodes.push({
              tag: el.tagName.toLowerCase(),
              text: (el.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 80),
              className: `FLOATING ${String(el.className || '').slice(0, 100)}`,
              color: hex(fgSolid),
              bg: hex(bg),
              ratio: Number(cr.toFixed(2)),
              need: 4.5,
              fail: cr + 1e-6 < 4.5,
              floating: true
            })
          })
        }
        return {
          count: nodes.length,
          fails: nodes.filter((n) => n.fail),
          rows: nodes
        }
      }, contrastHelpersSource())

      console.log(
        `${label} ${vp.name} ${name}: ${report.count} nodes, ${report.fails.length} fails`
      )
      for (const f of report.fails.slice(0, 12)) {
        console.log(`  FAIL ${f.ratio}:1 ${f.color} on ${f.bg} «${f.text}» .${f.className.slice(0, 60)}`)
      }
      for (const f of report.fails) {
        allFails.push({ route: name, viewport: vp.name, ...f })
      }
      allRows.push({ route: name, viewport: vp.name, ...report })

      if (process.env.CONTRAST_SCREENSHOTS !== '0') {
        await page.screenshot({
          path: `${outDir}/footer-${label}-${name}-${vp.name}.png`,
          fullPage: false
        })
      }
    } catch (err) {
      console.error(`FAIL ${vp.name} ${name}`, err.message)
    }
    await ctx.close()
  }
}

await browser.close()

const summary = {
  label,
  generatedAt: new Date().toISOString(),
  failCount: allFails.length,
  fails: allFails,
  pages: allRows.map((p) => ({
    route: p.route,
    viewport: p.viewport,
    count: p.count,
    failCount: p.fails.length,
    fails: p.fails
  }))
}
fs.writeFileSync(`${outDir}/footer-contrast-${label}.json`, JSON.stringify(summary, null, 2))
console.log(JSON.stringify({ failCount: allFails.length, uniqueTexts: [...new Set(allFails.map((f) => f.text))].slice(0, 40) }, null, 2))
process.exit(allFails.length ? 1 : 0)
