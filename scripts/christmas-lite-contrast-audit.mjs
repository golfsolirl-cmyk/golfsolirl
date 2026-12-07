/**
 * Marketing-route WCAG contrast audit (ancestor-aware), Christmas lite preview.
 * PREVIEW_URL=http://127.0.0.1:4173 node scripts/christmas-lite-contrast-audit.mjs
 */
import { chromium } from 'playwright'
import fs from 'node:fs'
import path from 'node:path'

const base = process.env.PREVIEW_URL || 'http://127.0.0.1:4173'
const outDir = '/opt/cursor/artifacts'
const routes = ['/', '/golf-bundles', '/plan-your-trip', '/hotels', '/golf-courses', '/transfers', '/contact', '/admin-login']
const widths = [1440, 768, 412]

const scanFn = () => {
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
    return out
  }
  const avg = (cols) => {
    if (!cols.length) return null
    const s = cols.reduce((a, c) => ({ r: a.r + c.r, g: a.g + c.g, b: a.b + c.b }), { r: 0, g: 0, b: 0 })
    return { r: s.r / cols.length, g: s.g / cols.length, b: s.b / cols.length, a: 1 }
  }
  const blend = (fg, bg) => ({
    r: fg.r * fg.a + bg.r * (1 - fg.a),
    g: fg.g * fg.a + bg.g * (1 - fg.a),
    b: fg.b * fg.a + bg.b * (1 - fg.a),
    a: 1
  })
  const lin = (c) => {
    const s = c / 255
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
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
  const isLarge = (st) => {
    const fontSizePx = parseFloat(st.fontSize) || 16
    const weight = parseInt(st.fontWeight, 10) || 400
    return fontSizePx >= 24 || (weight >= 700 && fontSizePx >= 18.66)
  }
  const violations = []
  let checked = 0
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT)
  let textNode
  while ((textNode = walker.nextNode())) {
    const text = (textNode.nodeValue || '').replace(/\s+/g, ' ').trim()
    if (!text) continue
    const el = textNode.parentElement
    if (!el || el.closest('.sr-only, [aria-hidden="true"]')) continue
    const st = getComputedStyle(el)
    if (st.visibility === 'hidden' || st.display === 'none' || Number(st.opacity) < 0.15) continue
    const rect = el.getBoundingClientRect()
    if (rect.width < 1 || rect.height < 1) continue
    let fg = parseColor(st.color)
    if (!fg) continue
    checked += 1
    const bg = effectiveBg(el)
    if (fg.a < 1) fg = blend(fg, bg)
    const r = ratio(fg, bg)
    const need = isLarge(st) ? 3 : 4.5
    if (r < need) {
      violations.push({
        text: text.slice(0, 60),
        ratio: Math.round(r * 100) / 100,
        need,
        color: st.color,
        tag: el.tagName.toLowerCase()
      })
    }
  }
  return { checked, violations }
}

const browser = await chromium.launch()
const all = []
for (const w of widths) {
  const page = await browser.newPage({ viewport: { width: w, height: 900 } })
  await page.addInitScript(() => {
    try {
      localStorage.setItem('gsol-cookie-consent', JSON.stringify({ necessary: true, analytics: false }))
    } catch {
      /* ignore */
    }
  })
  for (const route of routes) {
    await page.goto(`${base}${route}`, { waitUntil: 'networkidle', timeout: 60000 })
    await page.waitForTimeout(300)
    const result = await page.evaluate(scanFn)
    for (const v of result.violations) all.push({ route, w, ...v })
  }
  await page.close()
}
await browser.close()

const report = { base, failureCount: all.length, failures: all.slice(0, 40), checkedRoutes: routes.length * widths.length }
fs.mkdirSync(outDir, { recursive: true })
fs.writeFileSync(path.join(outDir, 'christmas-lite-contrast.json'), JSON.stringify(report, null, 2))
console.log(JSON.stringify({ failureCount: all.length, sample: all.slice(0, 8) }, null, 2))
process.exit(all.length ? 1 : 0)