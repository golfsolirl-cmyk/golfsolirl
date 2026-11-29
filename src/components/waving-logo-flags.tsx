import { useEffect, useRef, useState } from 'react'
import { useReducedMotion } from 'framer-motion'
import { getLogoFlagLayer, LOGO_FLAG_LAYERS } from '../lib/logo-flag-layers'
import { cx } from '../lib/utils'

type FlagKey = 'irish' | 'spanish'

type WavingLogoFlagsProps = {
  readonly className?: string
}

/**
 * Pixel-perfect crest flag layers cropped from the original logo.
 * Poles stay on the static crest; fabric waves with a pole-anchored mesh
 * (zero displacement at the hoist, rising toward the fly) plus a soft light ripple.
 * Pauses when the tab is hidden; static when prefers-reduced-motion.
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
      <WavingFlagCanvas flag="irish" phase={0} />
      <WavingFlagCanvas flag="spanish" phase={1.15} />
    </div>
  )
}

function WavingFlagCanvas({ flag, phase }: { readonly flag: FlagKey; readonly phase: number }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)
  const wrapRef = useRef<HTMLDivElement>(null)
  const [ready, setReady] = useState(false)
  const meta = getLogoFlagLayer(flag)
  const logo = LOGO_FLAG_LAYERS.logoSize

  useEffect(() => {
    const canvas = canvasRef.current
    const wrap = wrapRef.current
    if (!canvas || !wrap) return

    let cancelled = false
    let raf = 0
    let img: HTMLImageElement | null = null
    let visible = typeof document === 'undefined' ? true : document.visibilityState !== 'hidden'
    const start = performance.now()

    const cols = 28
    const rows = 14

    const draw = (now: number) => {
      if (cancelled || !img || !canvas) return
      const ctx = canvas.getContext('2d')
      if (!ctx) return

      const dpr = Math.min(2.5, window.devicePixelRatio || 1)
      const cssW = wrap.clientWidth
      const cssH = wrap.clientHeight
      if (cssW < 2 || cssH < 2) {
        raf = requestAnimationFrame(draw)
        return
      }

      const pxW = Math.max(1, Math.round(cssW * dpr))
      const pxH = Math.max(1, Math.round(cssH * dpr))
      if (canvas.width !== pxW || canvas.height !== pxH) {
        canvas.width = pxW
        canvas.height = pxH
      }

      const t = (now - start) / 1000
      const poleOnRight = meta.anchor === 'right'
      // Gentle breeze — not a storm
      const ampX = pxW * 0.018
      const ampY = pxH * 0.022
      const period = flag === 'irish' ? 5.4 : 6.1

      ctx.clearRect(0, 0, pxW, pxH)

      const colW = img.naturalWidth / cols
      const rowH = img.naturalHeight / rows
      const outColW = pxW / cols
      const outRowH = pxH / rows

      for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols
        const fromPole = poleOnRight ? 1 - u : u
        const ease = fromPole * fromPole * (3 - 2 * fromPole) // smoothstep
        const wave =
          Math.sin(t * ((Math.PI * 2) / period) + fromPole * 2.6 + phase) * ease
        const wave2 =
          Math.sin(t * ((Math.PI * 2) / (period * 0.72)) + fromPole * 4.1 + phase * 1.3) *
          ease *
          0.35
        const dx = (wave * ampX + wave2 * ampX * 0.45) * (poleOnRight ? -1 : 1)
        const dy = (wave * ampY * 0.55 + wave2 * ampY * 0.25) * (c % 2 === 0 ? 1 : -0.85)

        // Soft travelling light/shadow along the cloth
        const shade =
          1 +
          Math.sin(t * ((Math.PI * 2) / period) + fromPole * 3.2 + phase) * ease * 0.07 -
          fromPole * 0.02

        for (let r = 0; r < rows; r++) {
          const v = (r + 0.5) / rows
          const edgeY =
            Math.sin(t * ((Math.PI * 2) / period) + fromPole * 2.2 + v * 1.4 + phase) *
            ease *
            ampY *
            0.35

          const sx = c * colW
          const sy = r * rowH
          const sw = colW + 0.6
          const sh = rowH + 0.6
          const dxOut = c * outColW + dx
          const dyOut = r * outRowH + dy + edgeY

          ctx.save()
          if (shade !== 1) {
            ctx.filter = `brightness(${Math.max(0.88, Math.min(1.12, shade))})`
          }
          ctx.drawImage(img, sx, sy, sw, sh, dxOut, dyOut, outColW + 0.8, outRowH + 0.8)
          ctx.restore()
        }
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

    img = new Image()
    img.decoding = 'async'
    img.onload = () => {
      if (cancelled) return
      setReady(true)
      raf = requestAnimationFrame(draw)
    }
    img.onerror = () => {
      // Fall back to PNG if webp fails
      if (img && meta.srcWebp && img.src.includes('.webp')) {
        img.src = meta.src
      }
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
      className="absolute"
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

/** Cleared crest (poles only) for use under animated flag layers. */
export const CREST_FLAGS_CLEARED = {
  png: LOGO_FLAG_LAYERS.clearedPng,
  webp: LOGO_FLAG_LAYERS.clearedWebp
} as const
