import { Download, ExternalLink, Loader2, Mail, Printer, Share2 } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { LuxuryButton } from './ui/button'
import { PortalPdfCanvasPreview } from './portal-pdf-canvas-preview'
import { cx } from '../lib/utils'

export interface ProposalRowLite {
  readonly id: string
  readonly proposal_id: string
  readonly title: string | null
  readonly status: string
  readonly created_at: string
  readonly payload: unknown | null
}

export type TransferPortalDocumentRow = {
  readonly id: string
  readonly transfer_booking_id?: string | null
  readonly document_kind:
    | 'form_submission'
    | 'vat_quote'
    | 'terms_summary'
    | 'deposit_receipt'
    | 'payment_confirmation'
    | 'admin_sent'
    | 'letter'
    | 'quote'
    | 'receipt'
    | 'other'
  readonly title: string
  readonly storage_path: string
  readonly created_at: string
  readonly source_label?: string | null
}

type DocumentAccess = { readonly terms: boolean; readonly welcome: boolean }

type Selection =
  | { readonly kind: 'terms' }
  | { readonly kind: 'welcome' }
  | { readonly kind: 'proposal'; readonly row: ProposalRowLite }
  | { readonly kind: 'transfer_portal'; readonly row: TransferPortalDocumentRow }

function selectionKey(s: Selection | null): string | null {
  if (!s) {
    return null
  }
  if (s.kind === 'terms') {
    return 'terms'
  }
  if (s.kind === 'welcome') {
    return 'welcome'
  }
  if (s.kind === 'transfer_portal') {
    return `transfer:${s.row.id}`
  }
  return `proposal:${s.row.id}`
}

function transferDocKindOrder(k: TransferPortalDocumentRow['document_kind']): number {
  if (k === 'admin_sent' || k === 'letter' || k === 'quote' || k === 'receipt' || k === 'other') {
    return -1
  }
  if (k === 'vat_quote') {
    return 0
  }
  if (k === 'form_submission') {
    return 1
  }
  if (k === 'deposit_receipt') {
    return 2
  }
  if (k === 'payment_confirmation') {
    return 3
  }
  return 4
}

function friendlyDocKindLabel(k: TransferPortalDocumentRow['document_kind']): string {
  if (k === 'admin_sent') return 'Sent by Golf Sol'
  if (k === 'letter') return 'Letter'
  if (k === 'quote') return 'Quote'
  if (k === 'receipt') return 'Receipt'
  if (k === 'vat_quote') return 'VAT quote'
  if (k === 'form_submission') return 'Your request'
  if (k === 'terms_summary') return 'Terms summary'
  if (k === 'deposit_receipt') return 'Deposit invoice'
  if (k === 'payment_confirmation') return 'Paid in full invoice'
  return k.replace(/_/g, ' ')
}

function parseSelectionKey(
  key: string | null,
  access: DocumentAccess,
  showPdf: boolean,
  proposals: ProposalRowLite[],
  showProposals: boolean,
  transferPortalDocuments: readonly TransferPortalDocumentRow[]
): Selection | null {
  if (!key) {
    return null
  }
  if (key.startsWith('transfer:')) {
    const id = key.slice('transfer:'.length)
    const row = transferPortalDocuments.find((r) => r.id === id)
    if (row) {
      return { kind: 'transfer_portal', row }
    }
    return null
  }
  if (key === 'terms' && showPdf && access.terms) {
    return { kind: 'terms' }
  }
  if (key === 'welcome' && showPdf && access.welcome) {
    return { kind: 'welcome' }
  }
  if (key.startsWith('proposal:') && showProposals) {
    const id = key.slice('proposal:'.length)
    const row = proposals.find((p) => p.id === id)
    if (row?.payload && typeof row.payload === 'object') {
      return { kind: 'proposal', row }
    }
  }
  return null
}

function firstAvailableSelection(
  transferPortalDocuments: readonly TransferPortalDocumentRow[],
  access: DocumentAccess,
  showPdf: boolean,
  proposals: ProposalRowLite[],
  showProposals: boolean
): Selection | null {
  if (transferPortalDocuments.length > 0) {
    const rows = [...transferPortalDocuments]
    rows.sort((a, b) => {
      const t = new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      if (t !== 0) {
        return t
      }
      return transferDocKindOrder(a.document_kind) - transferDocKindOrder(b.document_kind)
    })
    return { kind: 'transfer_portal', row: rows[0] }
  }
  if (showPdf && access.terms) {
    return { kind: 'terms' }
  }
  if (showPdf && access.welcome) {
    return { kind: 'welcome' }
  }
  if (showProposals) {
    const row = proposals.find((p) => p.payload && typeof p.payload === 'object')
    if (row) {
      return { kind: 'proposal', row }
    }
  }
  return null
}

export type PortalClientProposalsPdfViewerProps = {
  readonly documentAccess: DocumentAccess
  readonly proposals: ProposalRowLite[]
  readonly proposalsError: string | null
  readonly showFormalProposalsList: boolean
  readonly showPdfLibraryOnDashboard: boolean
  readonly profilePortalPdfEnabled: boolean
  readonly loadProposalPdf: (row: ProposalRowLite) => Promise<Blob>
  readonly transferPortalDocuments?: readonly TransferPortalDocumentRow[]
  readonly loadTransferPortalPdf?: (row: TransferPortalDocumentRow) => Promise<Blob>
}

export function PortalClientProposalsPdfViewer({
  documentAccess,
  proposals,
  proposalsError,
  showFormalProposalsList,
  showPdfLibraryOnDashboard,
  profilePortalPdfEnabled,
  loadProposalPdf,
  transferPortalDocuments = [],
  loadTransferPortalPdf
}: PortalClientProposalsPdfViewerProps) {
  const iframeRef = useRef<HTMLIFrameElement | null>(null)
  const [selection, setSelection] = useState<Selection | null>(null)
  const [proposalBlobUrl, setProposalBlobUrl] = useState<string | null>(null)
  const [proposalLoadError, setProposalLoadError] = useState<string | null>(null)
  const [proposalLoading, setProposalLoading] = useState(false)

  const hasTransferShelf = transferPortalDocuments.length > 0 && typeof loadTransferPortalPdf === 'function'
  const hasAnyDoc =
    hasTransferShelf ||
    showPdfLibraryOnDashboard ||
    (showFormalProposalsList && proposals.some((p) => p.payload && typeof p.payload === 'object'))

  const sortedTransferDocs = useMemo(() => {
    const rows = [...transferPortalDocuments]
    rows.sort((a, b) => {
      const t = new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      if (t !== 0) {
        return t
      }
      return transferDocKindOrder(a.document_kind) - transferDocKindOrder(b.document_kind)
    })
    return rows
  }, [transferPortalDocuments])

  const syncSelection = useCallback(() => {
    const next = firstAvailableSelection(
      transferPortalDocuments,
      documentAccess,
      showPdfLibraryOnDashboard,
      proposals,
      showFormalProposalsList
    )
    setSelection((prev) => {
      const pk = selectionKey(prev)
      if (
        pk &&
        parseSelectionKey(
          pk,
          documentAccess,
          showPdfLibraryOnDashboard,
          proposals,
          showFormalProposalsList,
          transferPortalDocuments
        )
      ) {
        return prev
      }
      return next
    })
  }, [documentAccess, proposals, showFormalProposalsList, showPdfLibraryOnDashboard, transferPortalDocuments])

  useEffect(() => {
    syncSelection()
  }, [syncSelection])

  const embedSrc = useMemo(() => {
    if (!selection || selection.kind === 'proposal' || selection.kind === 'transfer_portal') {
      return null
    }
    if (typeof window === 'undefined') {
      return null
    }
    const origin = window.location.origin.replace(/\/+$/, '')
    if (selection.kind === 'terms') {
      return `${origin}/documents/terms?embed=1`
    }
    return `${origin}/documents/welcome?embed=1`
  }, [selection])

  useEffect(() => {
    if (!selection || (selection.kind !== 'proposal' && selection.kind !== 'transfer_portal')) {
      setProposalBlobUrl((u) => {
        if (u) {
          URL.revokeObjectURL(u)
        }
        return null
      })
      setProposalLoadError(null)
      setProposalLoading(false)
      return
    }

    if (selection.kind === 'transfer_portal' && !loadTransferPortalPdf) {
      setProposalLoadError('Document loader is not available.')
      setProposalLoading(false)
      return
    }

    let cancelled = false
    setProposalLoading(true)
    setProposalLoadError(null)
    setProposalBlobUrl((prev) => {
      if (prev) {
        URL.revokeObjectURL(prev)
      }
      return null
    })

    void (async () => {
      try {
        const raw =
          selection.kind === 'proposal'
            ? await loadProposalPdf(selection.row)
            : await loadTransferPortalPdf!(selection.row)
        if (cancelled) {
          return
        }
        const blob =
          raw.type === 'application/pdf' ? raw : new Blob([await raw.arrayBuffer()], { type: 'application/pdf' })
        const url = URL.createObjectURL(blob)
        setProposalBlobUrl(url)
      } catch (e) {
        if (!cancelled) {
          setProposalLoadError(e instanceof Error ? e.message : 'Could not load PDF.')
        }
      } finally {
        if (!cancelled) {
          setProposalLoading(false)
        }
      }
    })()

    return () => {
      cancelled = true
    }
  }, [selection, loadProposalPdf, loadTransferPortalPdf])

  useEffect(() => {
    return () => {
      setProposalBlobUrl((u) => {
        if (u) {
          URL.revokeObjectURL(u)
        }
        return null
      })
    }
  }, [])

  const viewerTitle = useMemo(() => {
    if (!selection) {
      return 'Documents'
    }
    if (selection.kind === 'terms') {
      return 'Terms & conditions'
    }
    if (selection.kind === 'welcome') {
      return 'Thank you — Golf Sol Ireland'
    }
    if (selection.kind === 'transfer_portal') {
      return selection.row.title.trim() || 'Document'
    }
    return selection.row.title?.trim() || selection.row.proposal_id
  }, [selection])

  const isPdfBlobSelection = selection?.kind === 'proposal' || selection?.kind === 'transfer_portal'
  const iframeSrc = isPdfBlobSelection ? null : embedSrc
  const pdfBlobSrc = isPdfBlobSelection ? proposalBlobUrl : null

  /** HTML house docs (terms / welcome) stay in a same-origin iframe. PDF blobs use canvas — Android Chrome cannot render PDFs in iframe/embed/object. */
  const iframeSandbox =
    'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms allow-downloads'

  const handlePrint = () => {
    if (pdfBlobSrc) {
      const win = window.open(pdfBlobSrc, '_blank', 'noopener,noreferrer')
      if (win) {
        const tryPrint = () => {
          try {
            win.focus()
            win.print()
          } catch {
            /* native PDF viewer may print via its own UI */
          }
        }
        window.setTimeout(tryPrint, 600)
      }
      return
    }
    const win = iframeRef.current?.contentWindow
    if (!win) {
      return
    }
    try {
      win.focus()
      win.print()
    } catch {
      window.print()
    }
  }

  const dashboardLink = typeof window !== 'undefined' ? `${window.location.origin.replace(/\/+$/, '')}/dashboard` : ''

  const shareBody = useMemo(() => {
    const lines = [
      `Golf Sol Ireland — ${viewerTitle}.`,
      `Open your client dashboard to read or print this document: ${dashboardLink}`
    ]
    return lines.join('\n')
  }, [viewerTitle, dashboardLink])

  const openWhatsApp = () => {
    window.open(`https://wa.me/?text=${encodeURIComponent(shareBody)}`, '_blank', 'noopener,noreferrer')
  }

  const openEmail = () => {
    window.location.href = `mailto:?subject=${encodeURIComponent(`Golf Sol Ireland — ${viewerTitle}`)}&body=${encodeURIComponent(shareBody)}`
  }

  const openInNewTab = () => {
    const src = pdfBlobSrc || iframeSrc
    if (!src) {
      return
    }
    window.open(src, '_blank', 'noopener,noreferrer')
  }

  const toolbarReady = Boolean(pdfBlobSrc || iframeSrc) && !proposalLoading

  const handleDownloadProposal = async () => {
    if (!proposalBlobUrl) {
      return
    }
    if (selection?.kind === 'proposal') {
      const a = document.createElement('a')
      a.href = proposalBlobUrl
      a.download = `golf-sol-ireland-${selection.row.proposal_id.replace(/[^\w.-]+/g, '-')}.pdf`
      a.click()
      return
    }
    if (selection?.kind === 'transfer_portal') {
      const leaf = selection.row.storage_path.split('/').pop() ?? 'document.pdf'
      const safe = leaf.replace(/[^\w.-]+/g, '-') || 'document.pdf'
      const a = document.createElement('a')
      a.href = proposalBlobUrl
      a.download = safe
      a.click()
    }
  }

  const pick = (key: string) => {
    const s = parseSelectionKey(
      key,
      documentAccess,
      showPdfLibraryOnDashboard,
      proposals,
      showFormalProposalsList,
      transferPortalDocuments
    )
    if (s) {
      setSelection(s)
    }
  }

  if (proposalsError && showFormalProposalsList && !hasTransferShelf) {
    return (
      <div className="mb-8 rounded-3xl border border-red-200/80 bg-red-50/90 px-6 py-4 text-base text-red-900 shadow-soft">
        {proposalsError}
      </div>
    )
  }

  if (!hasAnyDoc) {
    if (profilePortalPdfEnabled && !showPdfLibraryOnDashboard && !hasTransferShelf) {
      return (
        <div className="mb-8 rounded-[2rem] border border-forest-100 bg-offwhite/90 px-6 py-5 text-base text-forest-700 shadow-soft">
          <p className="font-medium text-forest-900">PDF library</p>
          <p className="mt-1 max-w-xl">
            This area is enabled for your account; when we send you terms or our thank-you document, they will appear in the
            viewer below.
          </p>
        </div>
      )
    }
    if (showFormalProposalsList && proposals.length === 0 && !proposalsError && !hasTransferShelf) {
      return (
        <div className="relative overflow-hidden rounded-[2rem] border border-forest-100 bg-white shadow-soft">
          <div
            aria-hidden="true"
            className="absolute left-0 right-0 top-0 h-1 bg-gradient-to-r from-brand-400 via-fairway-500 to-forest-700"
          />
          <div className="px-6 py-10 md:px-10 md:py-12">
            <h3 className="font-display text-xl font-semibold text-forest-950">No formal proposals yet</h3>
            <p className="mt-4 max-w-lg text-forest-600">
              When we email you a proposal from our admin tools, it will show here in the preview. You can print or share a link
              to this dashboard from the toolbar.
            </p>
          </div>
        </div>
      )
    }
    return null
  }

  const activeKey = selectionKey(selection)

  return (
    <div className="mb-8 min-w-0 max-w-full overflow-x-hidden rounded-[2rem] border border-forest-200/90 bg-[linear-gradient(165deg,#fffefb_0%,#f4faf6_40%,#eef6f0_100%)] shadow-[0_20px_60px_rgba(15,42,12,0.08)]">
      {proposalsError ? (
        <div className="border-b border-red-200/80 bg-red-50/90 px-5 py-3 text-base text-red-900" role="alert">
          {proposalsError}
        </div>
      ) : null}

      <div className="grid min-w-0 gap-0 lg:grid-cols-[minmax(0,280px)_minmax(0,1fr)]">
        <aside className="min-w-0 border-b border-forest-100/90 bg-white p-4 lg:border-b-0 lg:border-r lg:border-forest-100/90 lg:p-5">
          {hasTransferShelf ? (
            <>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Your documents</p>
              <p className="mt-1 text-sm leading-snug text-forest-600">
                Tap a file to open it. Quotes, letters, and receipts we send you all appear here.
              </p>
              <ul className="mt-3 max-h-[min(50vh,28rem)] space-y-1.5 overflow-y-auto pr-1">
                {sortedTransferDocs.map((row) => {
                  const k = `transfer:${row.id}`
                  return (
                    <li className="min-w-0" key={row.id}>
                      <button
                        className={cx(
                          'flex w-full min-w-0 flex-col rounded-xl px-3 py-3 text-left transition',
                          activeKey === k
                            ? 'ge-on-dark bg-gradient-to-r from-forest-950 to-forest-900 text-white shadow-md'
                            : 'border border-forest-100 bg-offwhite/70 text-forest-800 hover:border-fairway-300 hover:bg-white'
                        )}
                        onClick={() => pick(k)}
                        type="button"
                      >
                        <span className="break-words text-base font-semibold leading-snug">{row.title}</span>
                        <span
                          className={cx(
                            'mt-1 break-words text-sm font-medium',
                            activeKey === k ? 'text-emerald-100/90' : 'text-forest-600'
                          )}
                        >
                          {friendlyDocKindLabel(row.document_kind)}
                          {row.source_label?.trim() ? ` · ${row.source_label.trim()}` : ''}
                        </span>
                        <span
                          className={cx(
                            'mt-0.5 text-xs',
                            activeKey === k ? 'text-white/70' : 'text-ge-gray500'
                          )}
                        >
                          {new Date(row.created_at).toLocaleString(undefined, {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric'
                          })}
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : null}

          {showPdfLibraryOnDashboard && (documentAccess.terms || documentAccess.welcome) ? (
            <>
              <p className={cx('text-xs font-bold uppercase tracking-[0.18em] text-brand-600', hasTransferShelf ? 'mt-6' : '')}>
                House documents
              </p>
              <ul className="mt-3 space-y-1.5">
                {documentAccess.terms ? (
                  <li>
                    <button
                      className={cx(
                        'flex w-full items-center rounded-xl px-3 py-2.5 text-left text-base font-semibold transition',
                        activeKey === 'terms'
                          ? 'ge-on-dark bg-gradient-to-r from-forest-950 to-forest-900 text-white shadow-md'
                          : 'text-forest-800 hover:bg-forest-50'
                      )}
                      onClick={() => pick('terms')}
                      type="button"
                    >
                      Terms & conditions
                    </button>
                  </li>
                ) : null}
                {documentAccess.welcome ? (
                  <li>
                    <button
                      className={cx(
                        'flex w-full items-center rounded-xl px-3 py-2.5 text-left text-base font-semibold transition',
                        activeKey === 'welcome'
                          ? 'ge-on-dark bg-gradient-to-r from-forest-950 to-forest-900 text-white shadow-md'
                          : 'text-forest-800 hover:bg-forest-50'
                      )}
                      onClick={() => pick('welcome')}
                      type="button"
                    >
                      Thank you letter
                    </button>
                  </li>
                ) : null}
              </ul>
            </>
          ) : null}

          {showFormalProposalsList && proposals.length > 0 ? (
            <>
              <p className="mt-6 text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Formal proposals</p>
              <ul className="mt-2 max-h-[min(40vh,22rem)] space-y-1 overflow-y-auto pr-1">
                {proposals.map((row) => {
                  const hasPayload = Boolean(row.payload && typeof row.payload === 'object')
                  const k = `proposal:${row.id}`
                  return (
                    <li key={row.id}>
                      <button
                        className={cx(
                          'flex w-full flex-col rounded-xl px-3 py-2.5 text-left text-base transition',
                          activeKey === k
                            ? 'ge-on-dark bg-gradient-to-r from-forest-950 to-forest-900 text-white shadow-md'
                            : hasPayload
                              ? 'text-forest-800 hover:bg-forest-50'
                              : 'cursor-not-allowed text-ge-gray500'
                        )}
                        disabled={!hasPayload}
                        onClick={() => hasPayload && pick(k)}
                        type="button"
                      >
                        <span className="font-semibold leading-snug">{row.title?.trim() || row.proposal_id}</span>
                        <span
                          className={cx(
                            'mt-0.5 text-sm',
                            activeKey === k ? 'text-emerald-100/90' : 'text-ge-gray500'
                          )}
                        >
                          {row.proposal_id}
                          <span className="mx-1 opacity-60">·</span>
                          <span className="capitalize">{row.status}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            </>
          ) : null}
        </aside>

        <div className="flex min-h-0 min-w-0 flex-col bg-offwhite">
          <div className="flex min-w-0 flex-col gap-3 border-b border-forest-100/90 px-3 py-4 sm:px-4 md:px-6">
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand-600">Now viewing</p>
              <h3 className="font-display mt-1 break-words text-lg font-semibold leading-snug text-forest-950 sm:text-xl md:text-2xl">
                {viewerTitle}
              </h3>
              <p className="mt-1 text-sm text-forest-600">
                {isPdfBlobSelection
                  ? 'Scroll the pages below. Download opens the PDF; New tab uses your browser’s PDF viewer.'
                  : 'Scroll the document below. Use Download or Print if you want a copy.'}
              </p>
            </div>
            <div className="grid min-w-0 grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-5">
              <LuxuryButton
                className="!h-auto !min-h-[2.75rem] !w-full !justify-center !gap-1.5 !rounded-full !px-2 !py-2.5 !text-sm"
                disabled={!toolbarReady}
                onClick={handlePrint}
                type="button"
                variant="primary"
              >
                <Printer className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Print
              </LuxuryButton>
              <LuxuryButton
                className="!h-auto !min-h-[2.75rem] !w-full !justify-center !gap-1.5 !rounded-full !border-forest-200 !bg-white !px-2 !py-2.5 !text-sm !text-forest-900 shadow-sm hover:!bg-forest-50"
                disabled={!toolbarReady}
                onClick={openInNewTab}
                type="button"
                variant="white"
              >
                <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden />
                New tab
              </LuxuryButton>
              {isPdfBlobSelection ? (
                <LuxuryButton
                  className="!h-auto !min-h-[2.75rem] !w-full !justify-center !gap-1.5 !rounded-full !border-forest-200 !bg-white !px-2 !py-2.5 !text-sm !text-forest-900 shadow-sm hover:!bg-forest-50"
                  disabled={!proposalBlobUrl || proposalLoading}
                  onClick={() => void handleDownloadProposal()}
                  type="button"
                  variant="white"
                >
                  <Download className="h-3.5 w-3.5 shrink-0" aria-hidden />
                  Download
                </LuxuryButton>
              ) : null}
              <LuxuryButton
                className="!h-auto !min-h-[2.75rem] !w-full !justify-center !gap-1.5 !rounded-full !border-forest-200 !bg-white !px-2 !py-2.5 !text-sm !text-forest-900 shadow-sm hover:!bg-forest-50"
                onClick={openWhatsApp}
                type="button"
                variant="white"
              >
                <Share2 className="h-3.5 w-3.5 shrink-0 text-fairway-700" aria-hidden />
                WhatsApp
              </LuxuryButton>
              <LuxuryButton
                className="!h-auto !min-h-[2.75rem] !w-full !justify-center !gap-1.5 !rounded-full !border-forest-200 !bg-white !px-2 !py-2.5 !text-sm !text-forest-900 shadow-sm hover:!bg-forest-50"
                onClick={openEmail}
                type="button"
                variant="white"
              >
                <Mail className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Email
              </LuxuryButton>
            </div>
          </div>

          <div className="relative min-h-[min(72vh,52rem)] min-w-0 flex-1 p-3 md:p-5">
            {proposalLoading ? (
              <div className="absolute inset-0 z-[2] flex flex-col items-center justify-center gap-3 bg-white">
                <Loader2 className="h-10 w-10 animate-spin text-fairway-700" aria-hidden />
                <p className="text-base font-medium text-forest-700">Preparing document…</p>
              </div>
            ) : null}
            {proposalLoadError ? (
              <div className="rounded-2xl border border-red-200 bg-red-50/90 px-4 py-3 text-base text-red-900" role="alert">
                {proposalLoadError}
              </div>
            ) : null}

            {pdfBlobSrc && !proposalLoadError ? (
              <div className="relative min-w-0 overflow-x-hidden rounded-2xl border-2 border-forest-200/80 bg-white p-2 shadow-inner ring-1 ring-brand-200/30 sm:p-3">
                <PortalPdfCanvasPreview blobUrl={pdfBlobSrc} title={viewerTitle} />
              </div>
            ) : null}

            {iframeSrc && !proposalLoadError ? (
              <div className="relative h-[min(72vh,52rem)] min-w-0 overflow-hidden rounded-2xl border-2 border-forest-200/80 bg-white shadow-inner ring-1 ring-brand-200/30">
                <iframe
                  ref={iframeRef}
                  className="h-full w-full bg-white"
                  sandbox={iframeSandbox}
                  src={iframeSrc}
                  title={viewerTitle}
                />
              </div>
            ) : null}

            {!pdfBlobSrc && !iframeSrc && !proposalLoading && !proposalLoadError ? (
              <div className="flex h-[min(40vh,24rem)] flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-forest-200 bg-white px-6 text-center">
                <p className="font-display text-lg font-semibold text-forest-950">Choose a document</p>
                <p className="max-w-sm text-base text-forest-600">
                  Select a file from the list to read, download, or print it here.
                </p>
              </div>
            ) : null}
          </div>
        </div>
      </div>
    </div>
  )
}
