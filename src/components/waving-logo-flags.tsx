import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { getLogoFlagLayer, LOGO_FLAG_LAYERS } from '../lib/logo-flag-layers'
import { cx } from '../lib/utils'

type FlagKey = 'irish' | 'spanish'

type WavingLogoFlagsProps = {
  readonly className?: string
}

declare global {
  interface Window {
    /** Dev/test: absolute seconds for the wave clock (`0` = exact rest / original). */
    __gsolFlagWaveTime?: number | null
  }
}

/**
 * Pixel-perfect crest flag layers cropped from the original logo.
 * Pair with the flags-cleared crest base so only one of each flag shows.
 *
 * Continuous inverse-map bilinear warp (no column/row strips):
 * displacement is 0 at the pole and grows toward the fly.
 * At t=0 the warp is an identity — identical to the original crest flags.
 */
export function WavingLogoFlags({ className }: WavingLogoFlagsProps) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return null

  return (
    <div
      aria-hidden
      className={cx('pointer-events-none absolute inset-0 z-[12] overflow-visible', className)}
      data-waving-logo-flags
    >
      <WavingFlagLayer flag="irish" phase={0} />
      <WavingFlagLayer flag="spanish" phase={1.15} />
    </div>
  )
}

function WavingFlagLayer({ flag, phase }: { readonly flag: FlagKey; readonly phase: number }) {
  const meta = getLogoFlagLayer(flag)
  const logo = LOGO_FLAG_LAYERS.logoSize
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return

    let cancelled = false
    let raf = 0
    let visible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
    const wallStart = performance.now()

    let srcCanvas: HTMLCanvasElement | null = null
    let srcData: ImageData | null = null
    let outData: ImageData | null = null

    const poleOnRight = meta.anchor === 'right'
    const period = flag === 'irish' ? 5.6 : 6.3
    const omega = (Math.PI * 2) / period
    const omega2 = (Math.PI * 2) / (period * 0.78)
    // Continuous cloth motion via per-pixel bilinear inverse map (no column strips).
    // Moderate amp: visible breeze while fly-edge alpha stays smooth.
    const ampXNorm = 0.016
    const ampYNorm = 0.01
    const phaseSin = Math.sin(phase)
    const phase2Sin = Math.sin(phase * 1.25)

    const sampleBilinear = (
      data: Uint8ClampedArray,
      w: number,
      h: number,
      x: number,
      y: number,
      out: Uint8ClampedArray,
      oi: number
    ) => {
      if (x < -1 || y < -1 || x > w || y > h) {
        out[oi] = out[oi + 1] = out[oi + 2] = out[oi + 3] = 0
        return
      }
      const x0 = Math.floor(x)
      const y0 = Math.floor(y)
      const x1 = x0 + 1
      const y1 = y0 + 1
      const fx = x - x0
      const fy = y - y0
      const get = (px: number, py: number, c: number) => {
        if (px < 0 || py < 0 || px >= w || py >= h) return 0
        return data[(py * w + px) * 4 + c]!
      }
      for (let c = 0; c < 4; c++) {
        const v00 = get(x0, y0, c)
        const v10 = get(x1, y0, c)
        const v01 = get(x0, y1, c)
        const v11 = get(x1, y1, c)
        const v0 = v00 + (v10 - v00) * fx
        const v1 = v01 + (v11 - v01) * fx
        out[oi + c] = v0 + (v1 - v0) * fy
      }
    }

    const draw = (now: number) => {
      if (cancelled || !srcData || !srcCanvas) return
      const ctx = canvas.getContext('2d', { alpha: true })
      if (!ctx) return

      const dpr = Math.min(2, window.devicePixelRatio || 1)
      const cssW = wrap.clientWidth
      const cssH = wrap.clientHeight
      if (cssW < 2 || cssH < 2) {
        if (visible) raf = requestAnimationFrame(draw)
        return
      }

      const pxW = Math.max(1, Math.round(cssW * dpr))
      const pxH = Math.max(1, Math.round(cssH * dpr))
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW
        canvas.height = pxH
        outData = ctx.createImageData(pxW, pxH)
      }
      if (!outData || outData.width !== pxW || outData.height !== pxH) {
        outData = ctx.createImageData(pxW, pxH)
      }

      const forced = typeof window !== 'undefined' ? window.__gsolFlagWaveTime : null
      const t =
        typeof forced === 'number' && Number.isFinite(forced)
          ? forced
          : (now - wallStart) / 1000

      const sw = srcData.width
      const sh = srcData.height
      const src = srcData.data
      const dst = outData.data
      const ampX = pxW * ampXNorm
      const ampY = pxH * ampYNorm
      const scaleX = sw / pxW
      const scaleY = sh / pxH

      // Phase-cancelled so t=0 is exact identity for both flags (still out of phase while moving).
      const primaryAtT = Math.sin(t * omega + phase) - phaseSin
      const secondaryAtT = Math.sin(t * omega2 + phase * 1.25) - phase2Sin

      // Fast path: exact 1:1 blit at rest
      if (Math.abs(primaryAtT) < 1e-4 && Math.abs(secondaryAtT) < 1e-4) {
        ctx.setTransform(1, 0, 0, 1, 0, 0)
        ctx.clearRect(0, 0, pxW, pxH)
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.drawImage(srcCanvas, 0, 0, sw, sh, 0, 0, pxW, pxH)
      } else {
        for (let y = 0; y < pxH; y++) {
          const v = (y + 0.5) / pxH
          for (let x = 0; x < pxW; x++) {
            const u = (x + 0.5) / pxW
            const fromPole = poleOnRight ? 1 - u : u
            const ease = fromPole * fromPole * (3 - 2 * fromPole)
            const wave = primaryAtT * ease
            const wave2 = secondaryAtT * ease * 0.3
            const dx = (wave * ampX + wave2 * ampX * 0.4) * (poleOnRight ? -1 : 1)
            // Vertical ripple also phase-cancelled so t=0 stays identity (no rest-frame tear).
            const vertRipple =
              (Math.sin(t * omega + fromPole * 2.1 + v * 1.6 + phase) -
                Math.sin(fromPole * 2.1 + v * 1.6 + phase)) *
              ease *
              ampY *
              0.18
            const dy = wave * ampY * 0.55 + wave2 * ampY * 0.28 + vertRipple

            const sx = (x - dx + 0.5) * scaleX - 0.5
            const sy = (y - dy + 0.5) * scaleY - 0.5
            const oi = (y * pxW + x) * 4
            sampleBilinear(src, sw, sh, sx, sy, dst, oi)

            if (dst[oi + 3]! > 8) {
              // Shade delta is 0 at t=0 (phase-cancelled primary).
              const shade =
                1 + primaryAtT * ease * 0.04 - fromPole * 0.008 * Math.min(1, Math.abs(primaryAtT) * 8)
              const s = Math.max(0.92, Math.min(1.07, shade))
              dst[oi] = Math.min(255, dst[oi]! * s)
              dst[oi + 1] = Math.min(255, dst[oi + 1]! * s)
              dst[oi + 2] = Math.min(255, dst[oi + 2]! * s)
            }
          }
        }
        ctx.putImageData(outData, 0, 0)
      }

      if (visible) raf = requestAnimationFrame(draw)
    }

    const onVis = () => {
      visible = document.visibilityState !== 'hidden'
      if (visible) {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(draw)
      } else {
        cancelAnimationFrame(raf)
      }
    }

    const img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (cancelled) return
      srcCanvas = document.createElement('canvas')
      srcCanvas.width = img.naturalWidth
      srcCanvas.height = img.naturalHeight
      const sctx = srcCanvas.getContext('2d', { willReadFrequently: true, alpha: true })
      if (!sctx) return
      sctx.clearRect(0, 0, srcCanvas.width, srcCanvas.height)
      sctx.drawImage(img, 0, 0)
      srcData = sctx.getImageData(0, 0, srcCanvas.width, srcCanvas.height)
      setReady(true)
      raf = requestAnimationFrame(draw)
    }
    img.onerror = () => {
      if (img.src.includes('.webp')) img.src = meta.src
    }
    img.src = meta.srcWebp || meta.src

    document.addEventListener('visibilitychange', onVis)
    const ro = new ResizeObserver(() => {
      if (visible) {
        cancelAnimationFrame(raf)
        raf = requestAnimationFrame(draw)
      }
    })
    ro.observe(wrap)

    return () => {
      cancelled = true
      cancelAnimationFrame(raf)
      document.removeEventListener('visibilitychange', onVis)
      ro.disconnect()
    }
  }, [flag, meta, phase])

  const leftPct = (meta.bbox.x / logo.width) * 100
  const topPct = (meta.bbox.y / logo.height) * 100
  const widthPct = (meta.bbox.w / logo.width) * 100
  const heightPct = (meta.bbox.h / logo.height) * 100

  return (
    <div
      ref={wrapRef}
      className="absolute overflow-visible"
      data-flag-layer={flag}
      data-flag-ready={ready ? '1' : '0'}
      style={{
        left: `${leftPct}%`,
        top: `${topPct}%`,
        width: `${widthPct}%`,
        height: `${heightPct}%`,
        opacity: ready ? 1 : 0
      }}
    >
      <canvas ref={canvasRef} className="block h-full w-full" />
    </div>
  )
}

/** Cleared crest (flag fabric erased; poles remain) for the sticky lockup base. */
export const CREST_FLAGS_CLEARED = {
  png: LOGO_FLAG_LAYERS.clearedPng,
  webp: LOGO_FLAG_LAYERS.clearedWebp
} as const
