/**
 * Resolve extensionless relative imports in .ts sources and strip types.
 * Used by scripts/verify-itinerary-enquiry-payload.mjs (Node has no TS path mapping).
 */
import { readFileSync } from 'node:fs'
import { stripTypeScriptTypes } from 'node:module'
import { fileURLToPath } from 'node:url'

export async function resolve(specifier, context, nextResolve) {
  if ((specifier.startsWith('./') || specifier.startsWith('../')) && !/\.[a-z0-9]+$/i.test(specifier)) {
    return nextResolve(`${specifier}.ts`, context)
  }
  return nextResolve(specifier, context)
}

export async function load(url, context, nextLoad) {
  if (!url.endsWith('.ts')) {
    return nextLoad(url, context)
  }
  const raw = readFileSync(fileURLToPath(url), 'utf8')
  const source = stripTypeScriptTypes(raw, { mode: 'strip' })
  return {
    format: 'module',
    source,
    shortCircuit: true
  }
}
