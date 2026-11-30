import type { ClientPortalSectionId } from './client-sidebar'

const SECTION_BLURBS: Record<ClientPortalSectionId, string> = {
  home: 'What needs your attention next.',
  trip: 'Your day-by-day plan and transfer map.',
  payments: 'Accept a price, then pay by Monzo bank transfer.',
  messages: 'Ask for transfers, golf, or hotels — we reply here.',
  documents: 'Quotes and letters from Golf Sol.',
  contact: 'Phone, WhatsApp, and your contact details.',
  pass: 'Show this barcode to your driver.',
  perks: 'Extras on the Costa when we unlock them.'
}

/** One quiet line under the section title — no multi-step cards. */
export function ClientPortalSectionGuide(props: { readonly activeSection: ClientPortalSectionId }) {
  const blurb = SECTION_BLURBS[props.activeSection]
  return (
    <p className="mb-6 max-w-2xl font-ge text-base leading-relaxed text-forest-700" id="client-hub-welcome">
      {blurb}
    </p>
  )
}
