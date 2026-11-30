import { clientNavIdForSection, type ClientPortalSectionId } from './client-sidebar'

const SECTION_BLURBS: Record<string, string> = {
  home: 'What needs your attention next.',
  trip: 'Your day-by-day plan.',
  transfers: 'Route maps, pickup times, and your driver once paid.',
  payments: 'Accept a price, then pay by Monzo bank transfer.',
  messages: 'Ask us anything — transfers, golf, hotels — or reach the desk.',
  documents: 'Quotes and letters from Golf Sol.'
}

/** One quiet line under the section title. */
export function ClientPortalSectionGuide(props: { readonly activeSection: ClientPortalSectionId }) {
  const navId = clientNavIdForSection(props.activeSection)
  const blurb = SECTION_BLURBS[navId] ?? ''
  return (
    <p className="mb-6 max-w-2xl font-ge text-base leading-relaxed text-forest-700" id="client-hub-welcome">
      {blurb}
    </p>
  )
}
