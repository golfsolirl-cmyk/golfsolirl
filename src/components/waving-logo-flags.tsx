import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { GOLFSOL_BRAND_LOGO } from '../lib/brand-logo-assets'
import { getLogoFlagLayer, LOGO_FLAG_LAYERS } from '../lib/logo-flag-layers'
import { cx } from '../lib/utils'

type FlagKey = 'irish' | 'spanish'

type WavingCrestLogoProps = {
  readonly className?: string
  readonly alt?: string
  readonly width?: number
  readonly height?: number
  readonly sizes?: string
}

declare global {
  interface Window {
    /** Dev/test: absolute seconds for the wave clock (`0` = exact rest / original). */
    __gsolFlagWaveTime?: number | null
  }
}

type FlagRuntime = {
  readonly key: FlagKey
  readonly poleOnRight: boolean
  readonly phase: number
  readonly period: number
  readonly bbox: { readonly x: number; readonly y: number; readonly w: number; readonly h: number }
  mask: ImageData
}

/**
 * Single-canvas crest: the ORIGINAL logo with only the flag fabric pixels
 * pole-anchored and bilinear-warped. No cleared base, no overlay layers —
 * so there is no seam, doubled region, or hard crop edge.
 *
 * At t=0 the warp is an identity (phase-cancelled) — pixel-identical to the
 * static crest. Respects prefers-reduced-motion via the parent (returns null
 * path) or by not mounting this component.
 */
export function WavingCrestLogo({
  className,
  alt = 'GolfSol Ireland',
  width = LOGO_FLAG_LAYERS.logoSize.width,
  height = LOGO_FLAG_LAYERS.logoSize.height,
  sizes
}: WavingCrestLogoProps) {
  const reduceMotion = useReducedMotion()
  const wrapRef = useRef<HTMLDivElement>(null)
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    if (reduceMotion) return
    const wrap = wrapRef.current
    const canvas = canvasRef.current
    if (!wrap || !canvas) return

    let cancelled = false
    let raf = 0
    let visible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
    const wallStart = performance.now()

    let crest: HTMLCanvasElement | null = null
    let crestData: ImageData | null = null
    let outData: ImageData | null = null
    let flags: FlagRuntime[] = []

    const ampXNorm = 0.014
    const ampYNorm = 0.009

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

    const maskAt = (flag: FlagRuntime, sx: number, sy: number) => {
      const { bbox, mask } = flag
      const u = (sx - bbox.x) / bbox.w
      const v = (sy - bbox.y) / bbox.h
      if (u < -0.02 || v < -0.02 || u > 1.02 || v > 1.02) return 0
      const mx = u * (mask.width - 1)
      const my = v * (mask.height - 1)
      const x0 = Math.floor(mx)
      const y0 = Math.floor(my)
      const x1 = Math.min(mask.width - 1, x0 + 1)
      const y1 = Math.min(mask.height - 1, y0 + 1)
      const fx = mx - x0
      const fy = my - y0
      const a = (px: number, py: number) => {
        if (px < 0 || py < 0 || px >= mask.width || py >= mask.height) return 0
        return mask.data[(py * mask.width + px) * 4 + 3]! / 255
      }
      const a0 = a(x0, y0) * (1 - fx) + a(x1, y0) * fx
      const a1 = a(x0, y1) * (1 - fx) + a(x1, y1) * fx
      return a0 * (1 - fy) + a1 * fy
    }

    const draw = (now: number) => {
      if (cancelled || !crestData || !crest) return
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

      const sw = crestData.width
      const sh = crestData.height
      const src = crestData.data
      const dst = outData.data
      const scaleX = sw / pxW
      const scaleY = sh / pxH

      // Blit exact original first — non-flag pixels stay untouched (no seams).
      ctx.setTransform(1, 0, 0, 1, 0, 0)
      ctx.clearRect(0, 0, pxW, pxH)
      ctx.imageSmoothingEnabled = true
      ctx.imageSmoothingQuality = 'high'
      ctx.drawImage(crest, 0, 0, sw, sh, 0, 0, pxW, pxH)

      // Copy drawn pixels into outData for flag-region edits.
      const baseSnap = ctx.getImageData(0, 0, pxW, pxH)
      dst.set(baseSnap.data)

      const warped = new Uint8ClampedArray(4)
      let anyMotion = false
      for (const flag of flags) {
        const omega = (Math.PI * 2) / flag.period
        const omega2 = (Math.PI * 2) / (flag.period * 0.78)
        const phaseSin = Math.sin(flag.phase)
        const phase2Sin = Math.sin(flag.phase * 1.25)
        const primaryAtT = Math.sin(t * omega + flag.phase) - phaseSin
        const secondaryAtT = Math.sin(t * omega2 + flag.phase * 1.25) - phase2Sin
        if (Math.abs(primaryAtT) >= 1e-4 || Math.abs(secondaryAtT) >= 1e-4) anyMotion = true

        const ampX = pxW * ampXNorm
        const ampY = pxH * ampYNorm
        const pad = Math.ceil(Math.max(ampX, ampY) + 2)
        const x0 = Math.max(0, Math.floor((flag.bbox.x / sw) * pxW) - pad)
        const y0 = Math.max(0, Math.floor((flag.bbox.y / sh) * pxH) - pad)
        const x1 = Math.min(pxW, Math.ceil(((flag.bbox.x + flag.bbox.w) / sw) * pxW) + pad)
        const y1 = Math.min(pxH, Math.ceil(((flag.bbox.y + flag.bbox.h) / sh) * pxH) + pad)

        for (let y = y0; y < y1; y++) {
          const vNorm = (y + 0.5) / pxH
          for (let x = x0; x < x1; x++) {
            const sx = (x + 0.5) * scaleX - 0.5
            const sy = (y + 0.5) * scaleY - 0.5
            const m = maskAt(flag, sx, sy)
            if (m < 0.02) continue

            const u = (sx - flag.bbox.x) / flag.bbox.w
            const fromPole = flag.poleOnRight ? 1 - u : u
            const ease = fromPole * fromPole * (3 - 2 * fromPole)
            const wave = primaryAtT * ease
            const wave2 = secondaryAtT * ease * 0.3
            const dx = (wave * ampX + wave2 * ampX * 0.4) * (flag.poleOnRight ? -1 : 1)
            const vertRipple =
              (Math.sin(t * omega + fromPole * 2.1 + vNorm * 1.6 + flag.phase) -
                Math.sin(fromPole * 2.1 + vNorm * 1.6 + flag.phase)) *
              ease *
              ampY *
              0.18
            const dy = wave * ampY * 0.55 + wave2 * ampY * 0.28 + vertRipple

            const sampleX = (x - dx + 0.5) * scaleX - 0.5
            const sampleY = (y - dy + 0.5) * scaleY - 0.5
            const oi = (y * pxW + x) * 4
            sampleBilinear(src, sw, sh, sampleX, sampleY, warped, 0)

            // Soft blend warped fabric over the original crest (mask = flag alpha).
            const a = Math.min(1, m)
            dst[oi] = warped[0]! * a + dst[oi]! * (1 - a)
            dst[oi + 1] = warped[1]! * a + dst[oi + 1]! * (1 - a)
            dst[oi + 2] = warped[2]! * a + dst[oi + 2]! * (1 - a)
            dst[oi + 3] = Math.max(dst[oi + 3]!, warped[3]! * a)

            if (dst[oi + 3]! > 8 && a > 0.15) {
              const shade =
                1 + primaryAtT * ease * 0.035 - fromPole * 0.006 * Math.min(1, Math.abs(primaryAtT) * 8)
              const s = Math.max(0.93, Math.min(1.06, shade))
              dst[oi] = Math.min(255, dst[oi]! * s)
              dst[oi + 1] = Math.min(255, dst[oi + 1]! * s)
              dst[oi + 2] = Math.min(255, dst[oi + 2]! * s)
            }
          }
        }
      }

      if (anyMotion) {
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

    const loadImage = (src: string) =>
      new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image()
        img.decoding = 'async'
        img.onload = () => resolve(img)
        img.onerror = () => reject(new Error(`failed to load ${src}`))
        img.src = src
      })

    const boot = async () => {
      try {
        const crestImg = await loadImage(GOLFSOL_BRAND_LOGO.png)
        if (cancelled) return
        crest = document.createElement('canvas')
        crest.width = crestImg.naturalWidth
        crest.height = crestImg.naturalHeight
        const cctx = crest.getContext('2d', { willReadFrequently: true, alpha: true })
        if (!cctx) return
        cctx.clearRect(0, 0, crest.width, crest.height)
        cctx.drawImage(crestImg, 0, 0)
        crestData = cctx.getImageData(0, 0, crest.width, crest.height)

        const specs: Array<{ key: FlagKey; phase: number; period: number }> = [
          { key: 'irish', phase: 0, period: 5.6 },
          { key: 'spanish', phase: 1.15, period: 6.3 }
        ]
        const loaded: FlagRuntime[] = []
        for (const spec of specs) {
          const meta = getLogoFlagLayer(spec.key)
          let maskImg: HTMLImageElement
          try {
            maskImg = await loadImage(meta.srcWebp || meta.src)
          } catch {
            maskImg = await loadImage(meta.src)
          }
          if (cancelled) return
          const mc = document.createElement('canvas')
          mc.width = maskImg.naturalWidth
          mc.height = maskImg.naturalHeight
          const mctx = mc.getContext('2d', { willReadFrequently: true, alpha: true })
          if (!mctx) return
          mctx.clearRect(0, 0, mc.width, mc.height)
          mctx.drawImage(maskImg, 0, 0)
          loaded.push({
            key: spec.key,
            poleOnRight: meta.anchor === 'right',
            phase: spec.phase,
            period: spec.period,
            bbox: meta.bbox,
            mask: mctx.getImageData(0, 0, mc.width, mc.height)
          })
        }
        flags = loaded
        setReady(true)
        raf = requestAnimationFrame(draw)
      } catch {
        // Fall back: parent still has static crest if this fails to mount ready.
        setReady(false)
      }
    }

    void boot()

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
  }, [reduceMotion])

  if (reduceMotion) return null

  return (
    <div
      ref={wrapRef}
      className={cx('relative inline-block h-full w-auto', className)}
      data-crest-lockup-wave="canvas"
      data-waving-logo-flags
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {/* Static fallback until first frame is ready — identical original crest. */}
      <img
        src={GOLFSOL_BRAND_LOGO.png}
        alt={alt}
        width={width}
        height={height}
        sizes={sizes}
        decoding="async"
        fetchPriority="high"
        className={cx(
          'pointer-events-none absolute inset-0 h-full w-full object-contain',
          ready ? 'opacity-0' : 'opacity-100'
        )}
        data-crest-base="original"
        aria-hidden={ready ? true : undefined}
      />
      <canvas
        ref={canvasRef}
        className={cx('relative block h-full w-full', ready ? 'opacity-100' : 'opacity-0')}
        data-flag-ready={ready ? '1' : '0'}
        role="img"
        aria-label={alt}
      />
    </div>
  )
}

/** @deprecated Prefer WavingCrestLogo — kept for import compatibility during transition. */
export function WavingLogoFlags({ className }: { readonly className?: string }) {
  const reduceMotion = useReducedMotion()
  if (reduceMotion) return null
  return (
    <div aria-hidden className={cx('pointer-events-none absolute inset-0 z-[12]', className)} data-waving-logo-flags>
      {/* No-op overlay: motion lives in WavingCrestLogo now. */}
    </div>
  )
}

/** Cleared crest kept for scripts / offline tools; sticky lockup no longer uses it. */
export const CREST_FLAGS_CLEARED = {
  png: LOGO_FLAG_LAYERS.clearedPng,
  webp: LOGO_FLAG_LAYERS.clearedWebp
} as const
