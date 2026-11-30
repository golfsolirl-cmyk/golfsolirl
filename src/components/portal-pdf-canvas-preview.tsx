import { useEffect, useRef, useState } from 'react'
import { Loader2 } from 'lucide-react'
import { cx } from '../lib/utils'

type PortalPdfCanvasPreviewProps = {
  readonly blobUrl: string
  readonly title: string
  readonly className?: string
}

/**
 * Renders a PDF via pdf.js canvases — works on Android Chrome where native
 * PDF iframe / embed / object preview shows only the broken-document icon.
 */
export function PortalPdfCanvasPreview({ blobUrl, title, className }: PortalPdfCanvasPreviewProps) {
  const hostRef = useRef<HTMLDivElement | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const [pageCount, setPageCount] = useState(0)

  useEffect(() => {
    let cancelled = false
    let pdfDoc: { destroy: () => Promise<void> } | null = null
    const host = hostRef.current
    if (!host || !blobUrl) {
      return
    }

    host.replaceChildren()
    setLoading(true)
    setError(null)
    setPageCount(0)

    void (async () => {
      try {
        const pdfjs = await import('pdfjs-dist')
        pdfjs.GlobalWorkerOptions.workerSrc = new URL(
          'pdfjs-dist/build/pdf.worker.min.mjs',
          import.meta.url
        ).toString()

        const loadingTask = pdfjs.getDocument({ url: blobUrl })
        const pdf = await loadingTask.promise
        if (cancelled) {
          await pdf.destroy()
          return
        }
        pdfDoc = pdf
        setPageCount(pdf.numPages)

        const maxCssWidth = Math.min(host.clientWidth || 360, 900)

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum += 1) {
          if (cancelled) break
          const page = await pdf.getPage(pageNum)
          const base = page.getViewport({ scale: 1 })
          const scale = Math.max(1.15, (maxCssWidth * (window.devicePixelRatio || 1)) / base.width)
          const viewport = page.getViewport({ scale })

          const canvas = document.createElement('canvas')
          canvas.width = Math.floor(viewport.width)
          canvas.height = Math.floor(viewport.height)
          canvas.style.width = '100%'
          canvas.style.height = 'auto'
          canvas.style.display = 'block'
          canvas.style.marginBottom = pageNum < pdf.numPages ? '12px' : '0'
          canvas.setAttribute('role', 'img')
          canvas.setAttribute('aria-label', `${title} — page ${pageNum} of ${pdf.numPages}`)

          const ctx = canvas.getContext('2d')
          if (!ctx) {
            throw new Error('Canvas is not available in this browser.')
          }
          await page.render({ canvasContext: ctx, viewport, canvas }).promise
          if (!cancelled) {
            host.appendChild(canvas)
          }
        }
        if (!cancelled) {
          setLoading(false)
        }
      } catch (e) {
        if (!cancelled) {
          setError(e instanceof Error ? e.message : 'Could not render this PDF.')
          setLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
      void pdfDoc?.destroy()
      host.replaceChildren()
    }
  }, [blobUrl, title])

  return (
    <div className={cx('relative min-h-[min(60vh,36rem)] w-full min-w-0', className)}>
      {loading ? (
        <div className="absolute inset-0 z-[1] flex flex-col items-center justify-center gap-3 bg-white/95">
          <Loader2 aria-hidden className="h-9 w-9 animate-spin text-fairway-700" />
          <p className="text-base font-medium text-forest-700">Preparing preview…</p>
        </div>
      ) : null}
      {error ? (
        <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-base text-red-900" role="alert">
          <p className="font-semibold">Preview unavailable</p>
          <p className="mt-1">{error}</p>
          <p className="mt-2 text-sm">Use Download PDF or Open in new tab to read the file.</p>
        </div>
      ) : null}
      <div
        ref={hostRef}
        className="w-full min-w-0 overflow-x-hidden rounded-xl bg-white"
        data-portal-pdf-pages={pageCount || undefined}
      />
    </div>
  )
}
