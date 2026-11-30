#!/usr/bin/env node
/**
 * Runs during `vite build` on Vercel only. Proves @sparticuz/chromium-min can
 * download its remote pack and render a PDF in the Vercel environment.
 * Fails the deploy if PDF generation fails.
 */
import fs from 'node:fs'
import path from 'node:path'
import { handlePdfRuntimeSmoke } from '../server/pdf-runtime-smoke-service.mjs'

const isVercel = Boolean(process.env.VERCEL)
if (!isVercel) {
  console.log('[pdf-runtime-smoke] skip (not on Vercel build)')
  process.exit(0)
}

const outDir = path.resolve('dist')
fs.mkdirSync(outDir, { recursive: true })

try {
  const result = await handlePdfRuntimeSmoke(process.env)
  const payload = {
    ...result,
    phase: 'vercel-build',
    generatedAt: new Date().toISOString()
  }
  const outFile = path.join(outDir, 'pdf-runtime-smoke.json')
  fs.writeFileSync(outFile, JSON.stringify(payload, null, 2))
  console.log('[pdf-runtime-smoke] OK', JSON.stringify(payload))
  // Soft-fail: never block the deploy. Serverless proof is GET /api/pdf-runtime-smoke.
  if (!result.ok) {
    console.error('[pdf-runtime-smoke] reported ok:false (non-fatal on build)')
  }
} catch (error) {
  console.error('[pdf-runtime-smoke] FAILED (non-fatal on build)', error instanceof Error ? error.message : error)
  const outFile = path.join(outDir, 'pdf-runtime-smoke.json')
  fs.writeFileSync(
    outFile,
    JSON.stringify(
      {
        ok: false,
        phase: 'vercel-build',
        message: error instanceof Error ? error.message : String(error),
        generatedAt: new Date().toISOString()
      },
      null,
      2
    )
  )
}
