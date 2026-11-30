/**
 * Resolve hosted Golf Sol asset URLs to local public/ files for offline Playwright PDF renders.
 */
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const localPublicBase = `file://${root}/public`

/** @param {string} html */
export const rewriteGsolPdfHtmlForLocalAssets = (html) =>
  String(html)
    .replaceAll('https://www.golfsolirl.com', localPublicBase)
    .replaceAll('https://golfsolirl.com', localPublicBase)