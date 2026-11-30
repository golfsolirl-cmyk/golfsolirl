/**
 * Proposal PDF via transactional email HTML + Playwright.
 */
import { buildProposalDocument } from '../shared/document-templates.mjs'
import { leanDocumentSectionsHtml, leanLineItemsTableHtml } from './gsol-portal-document-html.mjs'
import { buildLeanTransactionalEmailHtml, escapeHtml, lean, leanFont } from './lean-email-shell.mjs'
import { GOLFSOL_BRAND_LOGO_HOSTED } from './brand-logo-assets.mjs'
import { getGsolSiteUrl } from './site-url.mjs'
import { renderGsolEmailHtmlToPdf } from './gsol-email-html-to-pdf.mjs'
import { GSOL_BUSINESS } from '../shared/business-details.mjs'

const slugify = (value) =>
  String(value ?? '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 40)

export const createProposalFilename = (proposalId) => `golf-sol-ireland-proposal-${slugify(proposalId)}.pdf`

const companyFooterHtml = () => {
  const lines = [
    GSOL_BUSINESS.legalName,
    GSOL_BUSINESS.addressOneLine,
    `Co. ${GSOL_BUSINESS.companyRegistrationNumber}`,
    GSOL_BUSINESS.email
  ]
  return lines.map((line) => escapeHtml(line)).join('<br/>')
}

const infoCardsAsSections = (cards) =>
  (cards || []).map((card) => ({
    title: card.title,
    points: Array.isArray(card.items) ? card.items : []
  }))

const summaryRows = (summary) => {
  const out = []
  for (const row of [...(summary?.topTiles || []), ...(summary?.bottomTiles || [])]) {
    if (row?.label && String(row.value ?? '').trim()) {
      out.push([String(row.label), String(row.value)])
    }
  }
  return out
}

/**
 * @param {Record<string, unknown>} rawPayload
 * @param {{ assertNoClip?: boolean, localAssets?: boolean }} [opts]
 */
export const buildProposalEmailStylePdf = async (rawPayload = {}, opts = {}) => {
  const doc = buildProposalDocument(rawPayload)
  const proposal = doc.meta
  const hero = doc.hero
  const site = getGsolSiteUrl().replace(/\/+$/, '')

  const sectionsHtml = leanDocumentSectionsHtml([
    ...infoCardsAsSections(doc.infoCards),
    {
      title: doc.summary?.title || 'Proposal pricing',
      body: doc.summary?.aside,
      points: (doc.summary?.noteLines || []).map((line) => `${line}: ${proposal.perPersonPrice}`)
    }
  ])

  const disclaimer =
    doc.disclaimer?.paragraphs?.length > 0
      ? `<p style="margin:20px 0 0;font-size:13px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;color:${lean.muted};font-family:${leanFont};">${escapeHtml(doc.disclaimer.title || 'Important')}</p>
      ${doc.disclaimer.paragraphs
        .map(
          (p) =>
            `<p style="margin:8px 0 0;font-size:14px;line-height:22px;color:${lean.body};font-family:${leanFont};">${escapeHtml(p)}</p>`
        )
        .join('')}`
      : ''

  const messageBlock = doc.messageBlock
    ? `<p style="margin:16px 0 0;font-size:15px;font-weight:700;color:${lean.forest};font-family:${leanFont};">${escapeHtml(doc.messageBlock.title)}</p>
       <p style="margin:8px 0 0;white-space:pre-wrap;font-size:15px;line-height:22px;color:${lean.body};font-family:${leanFont};">${escapeHtml(doc.messageBlock.body)}</p>`
    : ''

  const pricingTable = leanLineItemsTableHtml([
    { description: 'Estimated per person', total: proposal.perPersonPrice },
    { description: 'Estimated group total', total: proposal.groupTotal },
    { description: '20% deposit upfront', total: proposal.depositAmount },
    { description: 'Remaining balance', total: proposal.remainingBalance }
  ])

  const heroImageUrl = `${site}/images/fpf-cover-ba19c50a-8f84-4a1c-89ce-60aa6278573f.png`

  const html = buildLeanTransactionalEmailHtml({
    documentTitle: `${hero.title} · Golf Sol Ireland`,
    preheader: `Proposal ${proposal.proposalId} · ${proposal.packageName}`,
    kicker: hero.kicker,
    title: hero.title,
    lead: hero.description,
    rows: summaryRows(doc.summary),
    bodyHtml: `${pricingTable}${sectionsHtml}${messageBlock}${disclaimer}`,
    cta: { href: `${site}/dashboard`, label: 'Open your trip desk' },
    includePastCustomersGallery: false,
    logoUrl: GOLFSOL_BRAND_LOGO_HOSTED,
    heroImageUrl,
    heroImageAlt: 'Costa del Sol golf travel with Golf Sol Ireland',
    footerHtml: `${companyFooterHtml()}<br/><span style="font-size:12px;color:${lean.muted};">Proposal ${escapeHtml(proposal.proposalId)}</span>`
  })

  const filename = createProposalFilename(proposal.proposalId)
  const assertNoClip =
    opts?.assertNoClip === true || String(process.env.GSOL_PDF_ASSERT_NO_CLIP || '').trim() === '1'
  const { bytes } = await renderGsolEmailHtmlToPdf(html, {
    filename,
    assertNoClip,
    localAssets: Boolean(opts?.localAssets)
  })
  return { pdfBytes: bytes, proposal: doc.meta }
}