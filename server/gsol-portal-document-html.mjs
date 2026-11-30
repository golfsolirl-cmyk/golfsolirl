/**
 * Branded portal document HTML (lean email shell + print CSS).
 */
import { GSOL_BUSINESS } from '../shared/business-details.mjs'
import {
  buildLeanTransactionalEmailHtml,
  escapeHtml,
  lean,
  leanFont,
  leanMonzoPaymentBlockHtml
} from './lean-email-shell.mjs'
import { GOLFSOL_BRAND_LOGO_HOSTED } from './brand-logo-assets.mjs'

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

  const bodyHtml = `${amountHtml}${notesHtml ? `<div style="margin-top:20px;">${notesHtml}</div>` : ''}${qrHtml}`
  const paymentHtml =
    model.showPayment && model.payment ? leanMonzoPaymentBlockHtml(model.payment) : ''

  return buildLeanTransactionalEmailHtml({
    documentTitle: `${model.title} · Golf Sol Ireland`,
    preheader: `${model.kicker} ${model.reference}`.trim(),
    kicker: model.kicker,
    title: model.title,
    lead: model.lead || model.subtitle,
    rows,
    bodyHtml: `${bodyHtml}${paymentHtml ? `<div style="margin-top:20px;">${paymentHtml}</div>` : ''}`,
    includePastCustomersGallery: false,
    logoUrl: GOLFSOL_BRAND_LOGO_HOSTED,
    footerHtml: `${companyFooterHtml()}<br/><span style="font-size:12px;color:${lean.muted};">Document reference ${escapeHtml(model.reference)}</span>`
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