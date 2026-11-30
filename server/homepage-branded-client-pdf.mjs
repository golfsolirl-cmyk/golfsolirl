import { getGsolSiteUrl } from './site-url.mjs'
import { loadSitePaymentForEmail, paymentBlockFromSettings } from './load-site-payment-for-email.mjs'
import { buildGsolPortalDocumentPdf } from './gsol-portal-document-pdf.mjs'

const defaultSampleInput = () => ({
  clientName: 'Aoife Murphy',
  clientEmail: 'aoife.murphy@example.com',
  clientPhone: '+353 87 123 4567',
  enquiryRef: 'GSI-SAMPLE-001',
  travelDates: '12–19 April 2026',
  partySize: '4 golfers',
  tripSummary: 'Costa del Sol · 5 nights · 3 rounds · private transfers from Málaga',
  quoteLine: 'Indicative from EUR 2,450 per person (sample only)',
  quoteNote: 'Final price follows supplier confirmation and your written acceptance.'
})

/**
 * @param {Partial<ReturnType<typeof defaultSampleInput>>} [input]
 * @returns {Promise<Uint8Array>}
 */
export const buildHomepageBrandedClientPdfBytes = async (input = {}) => {
  const data = { ...defaultSampleInput(), ...input }
  const site = getGsolSiteUrl().replace(/\/+$/, '')
  const bank = await loadSitePaymentForEmail(process.env)
  const payment = paymentBlockFromSettings(bank, { paymentReference: data.enquiryRef })

  const { bytes } = await buildGsolPortalDocumentPdf({
    docType: 'proposal',
    ownerId: '',
    pdfKind: 'proposal',
    kicker: 'Client document',
    title: 'From plane to fairway',
    lead: 'Irish-owned golf travel — private transfers, hand-picked courses and golf-friendly stays in one trip desk.',
    reference: data.enquiryRef,
    rows: [
      { label: 'Guest name', value: data.clientName },
      { label: 'Email', value: data.clientEmail },
      { label: 'Phone / WhatsApp', value: data.clientPhone },
      { label: 'Reference', value: data.enquiryRef },
      { label: 'Travel dates', value: data.travelDates },
      { label: 'Party', value: data.partySize },
      { label: 'Trip summary', value: data.tripSummary }
    ],
    sections: [
      {
        title: 'Three services · one desk',
        points: ['Private transfers', 'Golf courses & tee times', 'Hotels & accommodation']
      },
      {
        title: 'Quote summary (sample)',
        points: [
          `Package: Stay & play · transfers included`,
          `Indicative price: ${data.quoteLine}`,
          data.quoteNote
        ]
      }
    ],
    amountLabel: 'Indicative',
    amountValue: data.quoteLine,
    showPayment: true,
    payment,
    cta: { href: `${site}/dashboard`, label: 'Open your trip desk' },
    heroImageUrl: `${site}/images/fpf-cover-ba19c50a-8f84-4a1c-89ce-60aa6278573f.png`,
    filename: `golfsol-client-overview-${data.enquiryRef.replace(/[^\w.-]+/g, '-').slice(0, 40)}.pdf`
  })
  return bytes
}

export const buildHomepageBrandedClientPdfSampleBytes = () => buildHomepageBrandedClientPdfBytes()