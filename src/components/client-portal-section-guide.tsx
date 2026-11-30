import { CLIENT_SIDEBAR_ITEMS, type ClientPortalSectionId } from './client-sidebar'

type SectionGuide = {
  readonly kicker: string
  readonly summary: string
  readonly steps: readonly string[]
}

const SECTION_GUIDES: Record<ClientPortalSectionId, SectionGuide> = {
  home: {
    kicker: 'Overview',
    summary: 'See what needs your attention — prices to accept, payments due, then your trip.',
    steps: ['Check any price waiting for you.', 'Pay what is due.', 'Open My trip for your itinerary.']
  },
  trip: {
    kicker: 'My trip',
    summary: 'Your dates, hotel, courses, and day-by-day journey — plus anything you want to add.',
    steps: ['Review your journey map.', 'Add transfers, golf, or accommodation if you need more.', 'Use Trip pass on travel day.']
  },
  payments: {
    kicker: 'Payments & receipts',
    summary: 'Accept a price, pay by card or bank transfer, then download receipts.',
    steps: ['Accept a price when you are happy.', 'Pay the deposit or balance.', 'Download your receipt PDF.']
  },
  messages: {
    kicker: 'Requests',
    summary: 'Ask for an extra transfer or message us about golf and hotels — we reply in the same thread.',
    steps: ['Request an extra transfer if you need one.', 'Message us about golf or hotels.', 'Open the thread when we reply.']
  },
  documents: {
    kicker: 'Documents',
    summary: 'Every PDF we email you — quotes, letters, terms, receipts — opens here.',
    steps: ['Pick a file from the list.', 'Read the preview.', 'Download or print a copy.']
  },
  contact: {
    kicker: 'Contact us',
    summary: 'Reach Golf Sol Ireland, or update how we reach you for pickups.',
    steps: ['Call or WhatsApp us if you need help.', 'Confirm your name and mobile.', 'Keep your account number handy.']
  },
  pass: {
    kicker: 'Trip pass',
    summary: 'Show this barcode to your driver for paid airport and hotel runs.',
    steps: ['Open this tab at pickup.', 'Show the barcode.', 'Settle payment under Payments first if nothing shows.']
  },
  perks: {
    kicker: 'Extras',
    summary: 'Open rewards on the Costa — plus Club Concierge when we unlock it for your trip.',
    steps: ['Browse open perks anytime.', 'Message us to activate an offer.', 'Use Club Concierge when unlocked.']
  }
}

/** Calm section intro — same pattern as AdminOperationsHubHero (no busy cards). */
export function ClientPortalSectionGuide(props: { readonly activeSection: ClientPortalSectionId }) {
  const guide = SECTION_GUIDES[props.activeSection]
  const navItem = CLIENT_SIDEBAR_ITEMS.find((item) => item.id === props.activeSection)
  const Icon = navItem?.icon

  return (
    <div
      className="mb-6 rounded-[2rem] border border-forest-100 bg-white px-5 py-5 shadow-soft sm:px-7 sm:py-6"
      id="client-hub-welcome"
    >
      <div className="flex items-start gap-3">
        {Icon ? (
          <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-forest-900 text-white">
            <Icon aria-hidden className="h-5 w-5" />
          </span>
        ) : null}
        <div className="min-w-0">
          <p className="font-ge text-xs font-extrabold uppercase tracking-[0.16em] text-brand-600">{guide.kicker}</p>
          <h2
            className="mt-1 font-display text-xl font-semibold tracking-tight text-forest-950 sm:text-2xl"
            id={`client-section-heading-${props.activeSection}`}
          >
            {navItem?.label ?? guide.kicker}
          </h2>
          <p className="mt-1 max-w-3xl text-base leading-relaxed text-forest-800">{guide.summary}</p>
        </div>
      </div>
      <ol className="mt-4 grid gap-3 lg:grid-cols-3">
        {guide.steps.map((step, index) => (
          <li
            className="flex gap-3 rounded-2xl border border-forest-100 bg-offwhite px-4 py-3 text-base leading-snug text-forest-900"
            key={step}
          >
            <span className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-forest-900 text-sm font-bold text-white">
              {index + 1}
            </span>
            <span className="pt-1">{step}</span>
          </li>
        ))}
      </ol>
    </div>
  )
}
