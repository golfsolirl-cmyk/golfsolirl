/**
 * After Vite build, write static HTML shells for indexable (+ noindex app) routes
 * so crawlers see title / description / canonical / robots without JS.
 * Output: dist/<path>/index.html (filesystem takes precedence over SPA rewrite).
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import {
  SITE_BASE,
  SPA_PAGE_META,
  NOINDEX_PATHS,
  shouldExcludeFromSitemap,
  canonicalUrlForPath,
  isRedirectSource
} from './seo-canonical-config.mjs'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const root = path.join(__dirname, '..')
const distDir = path.join(root, 'dist')

const SOURCE_FILES = [
  'src/data/seo-landing-pages.ts',
  'src/data/seo-search-cluster-pages.ts',
  'src/data/seo-ireland-search-pages.ts',
  'src/pages/golf-experience/data/content-pages.ts',
  'src/data/footer-article-pages.ts'
]

function read(rel) {
  const abs = path.join(root, rel)
  return fs.existsSync(abs) ? fs.readFileSync(abs, 'utf8') : ''
}

function unescapeTsString(raw) {
  return String(raw ?? '')
    .replace(/\\n/g, ' ')
    .replace(/\\'/g, "'")
    .replace(/\\"/g, '"')
    .replace(/\\`/g, '`')
    .replace(/\s+/g, ' ')
    .trim()
}

function pickStringField(block, field) {
  const re = new RegExp(`${field}\\s*:\\s*(['\`"])([\\s\\S]*?)\\1`, 'm')
  const m = block.match(re)
  return m ? unescapeTsString(m[2]) : null
}

/** Named page consts: `const contactPage ... = { metaTitle, subtitle }` */
function extractNamedPageConsts(src) {
  const map = new Map()
  const re =
    /(?:export\s+)?const\s+(\w+[Pp]age)\s*(?::\s*[^=]+)?=\s*\{([\s\S]*?)\n\}/g
  let m
  while ((m = re.exec(src)) !== null) {
    const name = m[1]
    const block = m[2]
    const metaTitle = pickStringField(block, 'metaTitle')
    const subtitle =
      pickStringField(block, 'subtitle') ||
      pickStringField(block, 'heroBody') ||
      pickStringField(block, 'description')
    if (metaTitle) {
      map.set(name, { metaTitle, description: subtitle || metaTitle })
    }
  }
  return map
}

/**
 * Extract path → meta from TS page maps / helpers.
 * Handles: '/path': { ... }, '/path': page({...}), '/path': namedRef,
 * course({ path, metaTitle, subtitle }), origin(...), style(...).
 */
function extractMetasFromSource(src, namedPages) {
  const out = new Map()

  // Helper factories: course({ path: '...', metaTitle: '...', subtitle: '...' })
  for (const helper of ['course', 'origin', 'style']) {
    const re = new RegExp(`${helper}\\(\\s*\\{([\\s\\S]*?)\\}\\s*\\)`, 'g')
    let m
    while ((m = re.exec(src)) !== null) {
      const block = m[1]
      const routePath = pickStringField(block, 'path')
      const metaTitle = pickStringField(block, 'metaTitle')
      const subtitle = pickStringField(block, 'subtitle')
      if (routePath && metaTitle) {
        out.set(routePath, { metaTitle, description: subtitle || metaTitle })
      }
    }
  }

  // Path keys: '/foo': …
  const keyRe = /['"](\/[^'"]+)['"]\s*:/g
  let km
  while ((km = keyRe.exec(src)) !== null) {
    const routePath = km[1]
    if (out.has(routePath)) continue
    const after = src.slice(km.index, km.index + 2500)

    // Named reference: '/contact': contactPage
    const named = after.match(
      new RegExp(`['"]${routePath.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}['"]\\s*:\\s*(\\w+[Pp]age)\\b`)
    )
    if (named && namedPages.has(named[1])) {
      out.set(routePath, namedPages.get(named[1]))
      continue
    }

    // Object / page({ ... }) within next chunk — require metaTitle for THIS block
    const objMatch = after.match(
      new RegExp(
        `['"]${routePath.replace(/[.*+?^${}()|[\\]\\\\]/g, '\\$&')}['"]\\s*:\\s*(?:page\\()?\\{([\\s\\S]{0,1800}?)\\}`
      )
    )
    if (objMatch) {
      const block = objMatch[1]
      const metaTitle = pickStringField(block, 'metaTitle')
      const subtitle =
        pickStringField(block, 'subtitle') ||
        pickStringField(block, 'heroBody') ||
        pickStringField(block, 'description')
      if (metaTitle) {
        out.set(routePath, { metaTitle, description: subtitle || metaTitle })
      }
    }
  }

  return out
}

function buildMetaCatalog() {
  const catalog = new Map()

  for (const [p, meta] of Object.entries(SPA_PAGE_META)) {
    catalog.set(p, { metaTitle: meta.metaTitle, description: meta.description, noIndex: false })
  }

  for (const file of SOURCE_FILES) {
    const src = read(file)
    if (!src) continue
    const named = extractNamedPageConsts(src)
    const extracted = extractMetasFromSource(src, named)
    for (const [p, meta] of extracted) {
      if (!catalog.has(p)) {
        catalog.set(p, { ...meta, noIndex: false })
      }
    }
  }

  for (const p of NOINDEX_PATHS) {
    if (!catalog.has(p)) {
      catalog.set(p, {
        metaTitle: 'Golf Sol Ireland',
        description: 'Private Golf Sol Ireland application page.',
        noIndex: true
      })
    } else {
      catalog.get(p).noIndex = true
    }
  }

  return catalog
}

function isHtmlRoutePath(p) {
  if (!p || typeof p !== 'string' || !p.startsWith('/')) return false
  if (p === '/') return true
  // Skip assets, API, and any path that looks like a file
  if (
    p.startsWith('/images/') ||
    p.startsWith('/assets/') ||
    p.startsWith('/fonts/') ||
    p.startsWith('/api/') ||
    p.startsWith('/brand-kit/') ||
    /\.[a-z0-9]{2,5}$/i.test(p)
  ) {
    return false
  }
  return true
}

function scrapeSitemapPaths() {
  const sitemapPath = path.join(root, 'public/sitemap.xml')
  if (!fs.existsSync(sitemapPath)) return []
  const xml = fs.readFileSync(sitemapPath, 'utf8')
  return [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)]
    .map((m) => {
      const loc = m[1]
      return loc.replace(SITE_BASE, '') || '/'
    })
    .filter(isHtmlRoutePath)
}

function scrapeSeoPathsFile() {
  const src = read('src/data/seo-landing-page-paths.ts')
  return [...src.matchAll(/['"](\/[^'"]+)['"]/g)].map((m) => m[1]).filter(isHtmlRoutePath)
}

function scrapeContentKeys() {
  const paths = new Set()
  for (const file of [
    'src/pages/golf-experience/data/content-pages.ts',
    'src/data/footer-article-pages.ts',
    'src/data/seo-landing-pages.ts',
    'src/data/seo-search-cluster-pages.ts',
    'src/data/seo-ireland-search-pages.ts',
    'src/pages/golf-experience/data/ge-content-page-paths.ts'
  ]) {
    const src = read(file)
    for (const m of src.matchAll(/['"](\/[^'"]+)['"]/g)) {
      if (isHtmlRoutePath(m[1])) paths.add(m[1])
    }
  }
  return [...paths]
}

function fallbackMeta(routePath) {
  const slug = routePath
    .replace(/^\//, '')
    .split('/')
    .filter(Boolean)
    .map((s) => s.replace(/-/g, ' '))
    .join(' · ')
  const label = slug
    ? slug.replace(/\b\w/g, (c) => c.toUpperCase())
    : 'Costa del Sol Golf Holidays from Ireland'
  return {
    metaTitle: `${label} | GolfSol Ireland`,
    description: `${label} — Costa del Sol golf holidays, courses, hotels and Málaga airport transfers for Irish golfers.`,
    noIndex: false
  }
}

function escapeHtml(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
}

function injectShell(html, { path: routePath, metaTitle, description, noIndex }) {
  const canonical = canonicalUrlForPath(routePath)
  const title = escapeHtml(metaTitle)
  const desc = escapeHtml(description)
  const robots = noIndex
    ? 'noindex, nofollow'
    : 'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'

  let next = html
  next = next.replace(/<title>[^<]*<\/title>/i, `<title>${title}</title>`)

  if (/name="description"/i.test(next)) {
    next = next.replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/>/i,
      `<meta name="description" content="${desc}" />`
    )
  } else {
    next = next.replace('</head>', `    <meta name="description" content="${desc}" />\n  </head>`)
  }

  if (/name="robots"/i.test(next)) {
    next = next.replace(
      /<meta\s+name="robots"\s+content="[^"]*"\s*\/>/i,
      `<meta name="robots" content="${robots}" />`
    )
  } else {
    next = next.replace('</head>', `    <meta name="robots" content="${robots}" />\n  </head>`)
  }

  next = next.replace(
    /<meta\s+property="og:url"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:url" content="${canonical}" />`
  )
  next = next.replace(
    /<meta\s+property="og:title"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:title" content="${title}" />`
  )
  next = next.replace(
    /<meta\s+property="og:description"\s+content="[^"]*"\s*\/>/i,
    `<meta property="og:description" content="${desc}" />`
  )
  next = next.replace(
    /<meta\s+name="twitter:title"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:title" content="${title}" />`
  )
  next = next.replace(
    /<meta\s+name="twitter:description"\s+content="[^"]*"\s*\/>/i,
    `<meta name="twitter:description" content="${desc}" />`
  )

  const linkCanonical = `<link rel="canonical" href="${canonical}" />`
  if (!/rel="canonical"/i.test(next)) {
    next = next.replace('</head>', `    ${linkCanonical}\n  </head>`)
  } else {
    next = next.replace(/<link\s+rel="canonical"\s+href="[^"]*"\s*\/>/i, linkCanonical)
  }

  const noscript = `<noscript><main><h1>${title}</h1><p>${desc}</p><p><a href="${canonical}">${escapeHtml(canonical)}</a></p></main></noscript>`
  if (!/<noscript><main>/i.test(next)) {
    next = next.replace('<div id="root"></div>', `<div id="root"></div>\n    ${noscript}`)
  }

  return next
}

function writeShell(template, routePath, meta) {
  const html = injectShell(template, {
    path: routePath,
    metaTitle: meta.metaTitle,
    description: meta.description,
    noIndex: Boolean(meta.noIndex)
  })
  if (routePath === '/') {
    fs.writeFileSync(path.join(distDir, 'index.html'), html)
    return
  }
  const outDir = path.join(distDir, ...routePath.split('/').filter(Boolean))
  // Refuse to clobber real static assets (e.g. image files mistaken for routes)
  if (fs.existsSync(outDir) && !fs.statSync(outDir).isDirectory()) {
    console.warn(`prerender-seo-shells: skip ${routePath} — conflicts with existing file`)
    return false
  }
  fs.mkdirSync(outDir, { recursive: true })
  fs.writeFileSync(path.join(outDir, 'index.html'), html)
  return true
}

if (!fs.existsSync(distDir)) {
  console.error('dist/ missing — run vite build first')
  process.exit(1)
}

const template = fs.readFileSync(path.join(distDir, 'index.html'), 'utf8')
const catalog = buildMetaCatalog()

const routeSet = new Set([
  '/',
  ...Object.keys(SPA_PAGE_META),
  ...scrapeSitemapPaths(),
  ...scrapeSeoPathsFile(),
  ...scrapeContentKeys(),
  ...NOINDEX_PATHS
])

let written = 0
let skippedRedirect = 0
let fallbackUsed = 0

for (const routePath of [...routeSet].sort()) {
  const normalized = routePath === '/' ? '/' : routePath.replace(/\/+$/, '') || '/'
  if (isRedirectSource(normalized)) {
    skippedRedirect += 1
    continue
  }
  // Still prerender noindex app routes even if "excluded" from sitemap
  const isNoindex = NOINDEX_PATHS.includes(normalized)
  if (shouldExcludeFromSitemap(normalized) && !isNoindex) {
    skippedRedirect += 1
    continue
  }

  let meta = catalog.get(normalized)
  if (!meta) {
    meta = fallbackMeta(normalized)
    fallbackUsed += 1
  }
  if (isNoindex) meta = { ...meta, noIndex: true }

  if (writeShell(template, normalized, meta) !== false) {
    written += 1
  }
}

console.log(
  `prerender-seo-shells: wrote ${written} HTML shells (fallback=${fallbackUsed}, skippedRedirects=${skippedRedirect}) under dist/`
)
