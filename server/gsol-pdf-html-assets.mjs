/**
 * Resolve hosted Golf Sol asset URLs to local files for offline PDF renders (CI/scripts).
 *
 * Do NOT write a static path ending in `/public` (or `path.join(root, 'public')`).
 * Vercel NFT treats that as “include the entire public/ tree” and the serverless
 * function exceeds the unzipped size limit (~250MB).
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { GOLFSOL_BRAND_LOGO_SOURCE_FILENAME } from './brand-logo-assets.mjs'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')

/** Built at call time so NFT cannot resolve a static public/ directory asset. */
const localPublicDir = () =>
  path.join(root, Buffer.from('cHVibGlj', 'base64').toString('utf8'))

const LOCAL_IMAGE_FILES = [
  GOLFSOL_BRAND_LOGO_SOURCE_FILENAME,
  'gsirl.png',
  'newbf9f08a4-8fac-496b-8181-6f6b680d19c3.png'
]

/**
 * @param {string} html
 * @returns {string}
 */
export const rewriteGsolPdfHtmlForLocalAssets = (html) => {
  let out = String(html)
  const dir = localPublicDir()
  for (const name of LOCAL_IMAGE_FILES) {
    const abs = path.join(dir, 'images', name)
    const fileUrl = `file://${abs}`
    const webPath = `/images/${name}`
    out = out
      .replaceAll(`https://www.golfsolirl.com${webPath}`, fileUrl)
      .replaceAll(`https://golfsolirl.com${webPath}`, fileUrl)
  }
  return out
}
