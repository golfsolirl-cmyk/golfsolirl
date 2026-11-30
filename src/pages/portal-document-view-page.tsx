import { useCallback, useEffect, useMemo, useState } from 'react'
import { Download, FileText, Loader2, Printer } from 'lucide-react'
import { useAuth } from '../providers/auth-provider'
import { LuxuryButton } from '../components/ui/button'
import { GSOL_PORTAL_DOCUMENT_PRINT_CSS } from '../lib/portal-document-print-css'

const parseDocFromPath = (path: string) => {
  const parts = path.replace(/\/+$/, '').split('/')
  const dashIdx = parts.indexOf('documents')
  if (dashIdx < 0 || parts.length < dashIdx + 3) {
    return null
  }
  return { docType: parts[dashIdx + 1] || '', id: parts[dashIdx + 2] || '', audience: parts[dashIdx - 1] || 'dashboard' }
}

export function PortalDocumentViewPage() {
  const auth = useAuth()
  const session = auth.session
  const parsed = useMemo(() => parseDocFromPath(window.location.pathname), [])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [title, setTitle] = useState('Document')
  const [bodyHtml, setBodyHtml] = useState('')
  const [filename, setFilename] = useState('golfsol-document.pdf')

  const backHref = parsed?.audience === 'admin' ? '/dashboard/admin/legacy' : '/dashboard'

  const pdfUrl = useMemo(() => {
    if (!parsed) return ''
    const q = new URLSearchParams({
      docType: parsed.docType,
      id: parsed.id,
      format: 'pdf'
    })
    return `/api/portal-document-view?${q.toString()}`
  }, [parsed])

  const load = useCallback(async () => {
    if (!parsed?.docType || !parsed.id) {
      setError('Invalid document link.')
      setLoading(false)
      return
    }
    if (!session?.access_token) {
      setError('Sign in to view this document.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const q = new URLSearchParams({
        docType: parsed.docType,
        id: parsed.id,
        format: 'json'
      })
      const res = await fetch(`/api/portal-document-view?${q.toString()}`, {
        headers: { Authorization: `Bearer ${session.access_token}` }
      })
      const data = (await res.json().catch(() => null)) as {
        message?: string
        title?: string
        filename?: string
        bodyHtml?: string
        html?: string
      } | null
      if (!res.ok) {
        throw new Error(data?.message || 'Could not load this document.')
      }
      setTitle(String(data?.title || 'Document'))
      setFilename(String(data?.filename || 'golfsol-document.pdf'))
      setBodyHtml(String(data?.bodyHtml || data?.html || ''))
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load this document.')
    } finally {
      setLoading(false)
    }
  }, [parsed, session?.access_token])

  useEffect(() => {
    void load()
  }, [load])

  const downloadPdf = useCallback(async () => {
    if (!session?.access_token || !pdfUrl) return
    const res = await fetch(pdfUrl, { headers: { Authorization: `Bearer ${session.access_token}` } })
    if (!res.ok) return
    const blob = await res.blob()
    const href = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = href
    a.download = filename
    a.click()
    URL.revokeObjectURL(href)
  }, [filename, pdfUrl, session?.access_token])

  return (
    <div className="min-h-screen bg-offwhite">
      <style>{GSOL_PORTAL_DOCUMENT_PRINT_CSS}</style>
      <header className="gsol-portal-doc-toolbar ge-on-dark border-b border-forest-900/10 bg-forest-950 text-white">
        <div className="mx-auto flex max-w-3xl flex-col gap-3 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-3">
            <FileText className="h-5 w-5 text-[#f4dfa6]" aria-hidden />
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#e8f5ee]">Golf Sol Ireland</p>
              <h1 className="font-display text-lg font-semibold text-white">{title}</h1>
            </div>
          </div>
          <div className="flex flex-wrap gap-2 print:hidden">
            <LuxuryButton className="!px-4 !py-2 !border-white/40 !text-white hover:!bg-white/10" onClick={() => (window.location.href = backHref)} type="button" variant="outline">
              Back
            </LuxuryButton>
            <LuxuryButton className="!px-4 !py-2 !border-white/40 !text-white hover:!bg-white/10" onClick={() => window.print()} type="button" variant="outline">
              <Printer className="mr-2 h-4 w-4" aria-hidden />
              Print
            </LuxuryButton>
            <LuxuryButton className="!px-4 !py-2" onClick={() => void downloadPdf()} type="button" variant="primary">
              <Download className="mr-2 h-4 w-4" aria-hidden />
              Download PDF
            </LuxuryButton>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-3 py-6 sm:px-4">
        {loading ? (
          <p className="flex items-center gap-2 text-forest-700">
            <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
            Loading document…
          </p>
        ) : null}
        {error ? (
          <div className="rounded-2xl border border-brand-200 bg-brand-50 px-5 py-4 text-forest-900">
            <p className="font-semibold">{error}</p>
            {!session?.access_token ? (
              <p className="mt-2 text-sm">
                <a className="font-semibold text-brand-700 underline" href="/login">
                  Sign in
                </a>{' '}
                to open invoices and receipts.
              </p>
            ) : null}
          </div>
        ) : null}
        {!loading && !error && bodyHtml ? (
          <div
            className="gsol-portal-doc-embed overflow-hidden rounded-2xl border border-forest-100 bg-white shadow-soft"
            dangerouslySetInnerHTML={{ __html: bodyHtml }}
          />
        ) : null}
      </main>
    </div>
  )
}