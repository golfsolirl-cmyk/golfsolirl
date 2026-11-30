/**
 * Branded portal document HTML (lean email shell + print CSS).
 */
import { GSOL_BUSINESS } from '../shared/business-details.mjs'
import {
  buildLeanTransactionalEmailHtml,
  escapeHtml,
  lean,
  leanEmailButtonHtml,
  leanFont,
  leanMonzoPaymentBlockHtml
} from './lean-email-shell.mjs'
import { GOLFSOL_BRAND_LOGO_HOSTED } from './brand-logo-assets.mjs'
import { getGsolSiteUrl } from './site-url.mjs'

/** Customer PDF kinds aligned with transactional emails (no Stripe copy in templates). */
export const GSOL_PORTAL_DOCUMENT_KINDS = [
  'invoice',
  'deposit_receipt',
  'payment_receipt',
  'paid_in_full',
  'quotation',
  'proposal',
  'booking_confirmation',
  'refund_receipt',
  'enquiry_acknowledgement',
  'terms_summary',
  'packing_checklist',
  'traveller_contacts',
  'itinerary',
  'website_quote',
  'transfer_vat_quote',
  'transfer_form_snapshot',
  'customer_letter'
]

/**
 * @param {{ description: string, qty?: string, unit?: string, total?: string }[]} lineItems
 */
export const leanLineItemsTableHtml = (lineItems) => {
  const items = Array.isArray(lineItems) ? lineItems.filter((r) => r && String(r.description ?? '').trim()) : []
  if (!items.length) return ''
  // Description owns ~62% width so prose reads normally; Qty/Unit/Total stay compact
  // and nowrap so long item text never crushes prices into vertical glyphs.
  const head = `<tr style="background:${lean.forest};color:#fff;">
    <th align="left" class="gsol-li-desc" width="62%" style="width:62%;padding:12px 14px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;font-family:${leanFont};">Item</th>
    <th align="right" class="gsol-li-num" width="10%" style="width:10%;padding:12px 8px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;font-family:${leanFont};white-space:nowrap;">Qty</th>
    <th align="right" class="gsol-li-num" width="14%" style="width:14%;padding:12px 8px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;font-family:${leanFont};white-space:nowrap;">Unit</th>
    <th align="right" class="gsol-li-num" width="14%" style="width:14%;padding:12px 14px;font-size:12px;text-transform:uppercase;letter-spacing:0.06em;font-family:${leanFont};white-space:nowrap;">Total</th>
  </tr>`
  const body = items
    .map(
      (row, i) => `<tr style="background:${i % 2 ? lean.rowAlt : lean.card};">
      <td class="gsol-li-desc" width="62%" style="width:62%;padding:12px 14px;font-size:15px;line-height:22px;color:${lean.ink};font-family:${leanFont};white-space:pre-wrap;word-break:normal;overflow-wrap:break-word;vertical-align:top;">${escapeHtml(row.description)}</td>
      <td class="gsol-li-num" width="10%" style="width:10%;padding:12px 8px;font-size:14px;color:${lean.body};font-family:${leanFont};text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(row.qty || '—')}</td>
      <td class="gsol-li-num" width="14%" style="width:14%;padding:12px 8px;font-size:14px;color:${lean.body};font-family:${leanFont};text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(row.unit || '—')}</td>
      <td class="gsol-li-num" width="14%" style="width:14%;padding:12px 14px;font-size:14px;font-weight:700;color:${lean.forest};font-family:${leanFont};text-align:right;vertical-align:top;white-space:nowrap;">${escapeHtml(row.total || '—')}</td>
    </tr>`
    )
    .join('')
  return `<table class="gsol-line-items" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border-collapse:collapse;table-layout:fixed;width:100%;border:1px solid ${lean.border};border-radius:14px;">
    <colgroup>
      <col class="gsol-li-col-desc" style="width:62%;" />
      <col class="gsol-li-col-num gsol-li-col-qty" style="width:10%;" />
      <col class="gsol-li-col-num gsol-li-col-unit" style="width:14%;" />
      <col class="gsol-li-col-num gsol-li-col-total" style="width:14%;" />
    </colgroup>
    ${head}${body}
  </table>`
}

/**
 * @param {{ title: string, body?: string, points?: string[] }[]} sections
 */
export const leanDocumentSectionsHtml = (sections) => {
  const list = Array.isArray(sections) ? sections.filter((s) => s && String(s.title ?? '').trim()) : []
  if (!list.length) return ''
  return list
    .map((section) => {
      const pts = Array.isArray(section.points) ? section.points.filter((p) => String(p ?? '').trim()) : []
      const pointsHtml = pts.length
        ? `<ul style="margin:12px 0 0;padding:0 0 0 20px;color:${lean.body};font-size:15px;line-height:22px;font-family:${leanFont};">
        ${pts.map((p) => `<li style="margin:0 0 8px;">${escapeHtml(p)}</li>`).join('')}
      </ul>`
        : ''
      const body = String(section.body || '').trim()
      const bodyHtml = body
        ? `<p style="margin:8px 0 0;font-size:15px;line-height:22px;color:${lean.body};font-family:${leanFont};white-space:pre-wrap;word-break:break-word;">${escapeHtml(body)}</p>`
        : ''
      return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:14px 0 0;border:1px solid ${lean.border};border-radius:14px;overflow:hidden;">
      <tr><td style="padding:18px 20px;background:${lean.rowAlt};">
        <p style="margin:0;font-size:14px;font-weight:800;color:${lean.forest};font-family:${leanFont};">${escapeHtml(section.title)}</p>
        ${bodyHtml}${pointsHtml}
      </td></tr>
    </table>`
    })
    .join('')
}

/**
 * Bullet / section PDFs (terms, contacts, packing) — same lean email shell as portal docs.
 * @param {{
 *   title: string
 *   kicker?: string
 *   lead?: string
 *   sections?: { title: string, body?: string, points?: string[] }[]
 *   payment?: Parameters<typeof leanMonzoPaymentBlockHtml>[0] | null
 *   showPayment?: boolean
 *   footerNote?: string
 *   includePastCustomersGallery?: boolean
 *   heroImageUrl?: string
 * }} opts
 */
export const buildGsolSectionsDocumentHtml = (opts) => {
  const site = getGsolSiteUrl().replace(/\/+$/, '')
  const sectionsHtml = leanDocumentSectionsHtml(opts.sections)
  const paymentHtml = opts.showPayment !== false && opts.payment ? leanMonzoPaymentBlockHtml(opts.payment) : ''
  const footerExtra = String(opts.footerNote || '').trim()
  return buildLeanTransactionalEmailHtml({
    documentTitle: `${opts.title} · Golf Sol Ireland`,
    preheader: String(opts.lead || opts.title).slice(0, 120),
    kicker: opts.kicker || 'Document',
    title: opts.title,
    lead: opts.lead,
    bodyHtml: `${sectionsHtml}${paymentHtml ? `<div style="margin-top:20px;">${paymentHtml}</div>` : ''}`,
    includePastCustomersGallery: opts.includePastCustomersGallery === true,
    logoUrl: GOLFSOL_BRAND_LOGO_HOSTED,
    heroImageUrl: opts.heroImageUrl || '',
    footerHtml: `${companyFooterHtml()}${
      footerExtra
        ? `<br/><span style="font-size:12px;color:${lean.muted};">${escapeHtml(footerExtra)}</span>`
        : ''
    }<br/><a href="${escapeHtml(site)}" style="color:${lean.muted};font-size:12px;">${escapeHtml(site.replace(/^https?:\/\//, ''))}</a>`
  })
}

export const GSOL_PORTAL_DOCUMENT_PRINT_CSS = `
@media print {
  .gsol-portal-doc-toolbar,
  .gsol-portal-doc-toolbar * {
    display: none !important;
    visibility: hidden !important;
  }
  body.gsol-portal-doc-shell {
    background: #ffffff !important;
    padding: 0 !important;
    margin: 0 !important;
  }
}
@media screen {
  body.gsol-portal-doc-shell {
    margin: 0;
    background: ${lean.cream};
    font-family: ${leanFont};
  }
  .gsol-portal-doc-toolbar {
    position: sticky;
    top: 0;
    z-index: 40;
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
    align-items: center;
    justify-content: space-between;
    padding: 14px 20px;
    background: ${lean.forest};
    color: #fff;
    box-shadow: 0 4px 24px rgba(6, 59, 42, 0.25);
  }
  .gsol-portal-doc-toolbar a,
  .gsol-portal-doc-toolbar button {
    font-family: ${leanFont};
    font-size: 15px;
    font-weight: 700;
    border-radius: 12px;
    padding: 10px 18px;
    border: none;
    cursor: pointer;
    text-decoration: none;
    display: inline-block;
  }
  .gsol-portal-doc-toolbar .primary {
    background: ${lean.gold};
    color: ${lean.forest};
  }
  .gsol-portal-doc-toolbar .secondary {
    background: rgba(255, 255, 255, 0.12);
    color: #fff;
    border: 1px solid rgba(255, 255, 255, 0.25);
  }
  .gsol-portal-doc-embed {
    max-width: 640px;
    margin: 0 auto;
    padding: 16px 8px 32px;
  }
}
`

const companyFooterHtml = () => {
  const lines = [
    GSOL_BUSINESS.legalName,
    GSOL_BUSINESS.addressOneLine,
    `Ireland ${GSOL_BUSINESS.irishPhoneDisplay} · Spain ${GSOL_BUSINESS.spanishPhoneDisplay}`,
    `${GSOL_BUSINESS.email} · ${GSOL_BUSINESS.websiteDisplay}`,
    GSOL_BUSINESS.registeredInLabel
  ]
  return lines.map((line) => escapeHtml(line)).join('<br/>')
}

/**
 * @param {object} model
 * @param {{ qrDataUrl?: string | null }} [opts]
 */
export const buildGsolPortalDocumentBodyHtml = (model, opts = {}) => {
  const rows = (model.rows || []).map((r) => [r.label, r.value])
  const notes = String(model.notes || '').trim()
  const notesHtml = notes
    ? `<p style="margin:0 0 8px;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${lean.muted};">Notes</p>
       <p style="margin:0;white-space:pre-wrap;word-break:break-word;font-size:16px;line-height:24px;color:${lean.body};">${escapeHtml(notes)}</p>`
    : ''
  const amountHtml =
    model.amountLabel && model.amountValue
      ? `<p style="margin:20px 0 0;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${lean.muted};">${escapeHtml(model.amountLabel)}</p>
         <p style="margin:6px 0 0;font-size:32px;line-height:40px;font-weight:800;color:${lean.forest};">${escapeHtml(model.amountValue)}</p>`
      : ''

  let qrHtml = ''
  if (opts.qrDataUrl) {
    qrHtml = `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:16px 0 0;border:1px solid ${lean.border};border-radius:16px;overflow:hidden;">
  <tr><td style="padding:20px;text-align:center;background:${lean.rowAlt};">
    <p style="margin:0 0 12px;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${lean.forestSoft};">${escapeHtml(model.qrCaption || 'Driver pass')}</p>
    <img src="${escapeHtml(opts.qrDataUrl)}" width="200" height="200" alt="Driver pass QR code" style="display:inline-block;width:200px;height:200px;border:0;">
  </td></tr>
</table>`
  }

  const lineItemsHtml = leanLineItemsTableHtml(model.lineItems)
  const sectionsHtml = leanDocumentSectionsHtml(model.sections)
  const cta = model.cta && model.cta.href ? model.cta : null
  const ctaHtml = cta ? leanEmailButtonHtml({ href: cta.href, label: cta.label || 'Open your trip desk' }) : ''

  const bodyHtml = `${amountHtml}${lineItemsHtml}${sectionsHtml}${
    notesHtml ? `<div style="margin-top:20px;">${notesHtml}</div>` : ''
  }${qrHtml}${ctaHtml ? `<div style="margin-top:20px;">${ctaHtml}</div>` : ''}`
  const paymentHtml =
    model.showPayment && model.payment ? leanMonzoPaymentBlockHtml(model.payment) : ''

  const refLine = String(model.reference || '').trim()
  const footerRef = refLine
    ? `<br/><span style="font-size:12px;color:${lean.muted};">Document reference ${escapeHtml(refLine)}</span>`
    : ''

  return buildLeanTransactionalEmailHtml({
    documentTitle: `${model.title} · Golf Sol Ireland`,
    preheader: `${model.kicker} ${refLine}`.trim(),
    kicker: model.kicker,
    title: model.title,
    lead: model.lead || model.subtitle,
    rows,
    bodyHtml: `${bodyHtml}${paymentHtml ? `<div style="margin-top:20px;">${paymentHtml}</div>` : ''}`,
    cta: !ctaHtml && model.cta?.href ? model.cta : null,
    includePastCustomersGallery: false,
    logoUrl: GOLFSOL_BRAND_LOGO_HOSTED,
    heroImageUrl: String(model.heroImageUrl || '').trim(),
    heroImageAlt: String(model.heroImageAlt || 'Golf Sol Ireland').trim(),
    footerHtml: `${companyFooterHtml()}${footerRef}`
  })
}

/**
 * Full page with optional toolbar (server-side print/download links).
 * @param {object} model
 * @param {{ toolbar?: { backHref: string, pdfHref: string, title?: string } | null, qrDataUrl?: string | null }} [opts]
 */
export const buildGsolPortalDocumentHtml = (model, opts = {}) => {
  const inner = buildGsolPortalDocumentBodyHtml(model, opts)
  const toolbar = opts.toolbar
    ? `<div class="gsol-portal-doc-toolbar" role="banner">
        <div>
          <p style="margin:0;font-size:13px;opacity:0.85;">${escapeHtml(opts.toolbar.title || model.title)}</p>
        </div>
        <div style="display:flex;flex-wrap:wrap;gap:10px;">
          <a class="secondary" href="${escapeHtml(opts.toolbar.backHref)}">Back</a>
          <button type="button" class="primary" onclick="window.print()">Print</button>
          <a class="primary" href="${escapeHtml(opts.toolbar.pdfHref)}" download>Download PDF</a>
        </div>
      </div>`
  : ''

  return `<!doctype html>
<html lang="en-IE">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${escapeHtml(model.title)} · Golf Sol Ireland</title>
  <style>${GSOL_PORTAL_DOCUMENT_PRINT_CSS}</style>
</head>
<body class="gsol-portal-doc-shell">
  ${toolbar}
  <div class="gsol-portal-doc-embed">${inner}</div>
</body>
</html>`
}