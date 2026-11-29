import { GeSection } from '../components/ge-section'

const links = [
  { label: 'Transfers', href: '/services/transport' },
  { label: 'Golf courses', href: '/golf-courses' },
  { label: 'Hotels', href: '/accommodation' }
] as const

const tripBeats = ['WhatsApp', 'Quote', 'Meet & Greet', 'Tee transfers', 'Home via AGP'] as const

/** Thin secondary strip — services live under bundles, not as competing cards. */
export function GeHomeWhatWeDo() {
  return (
    <GeSection background="cream" className="border-t border-chrome-200/80 py-8 sm:py-10" id="how-it-works">
      <div className="mx-auto max-w-[920px] space-y-5">
        <div className="flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
          <p className="font-ge text-[0.95rem] leading-6 text-ge-gray600">
            Every bundle can include private transfers, tee times and your hotel.
          </p>
          <nav aria-label="Trip building blocks" className="flex flex-wrap gap-x-5 gap-y-2">
            {links.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-gs-dark underline decoration-brand-500/40 underline-offset-4 hover:text-gs-green"
              >
                {link.label}
              </a>
            ))}
          </nav>
        </div>
        <div className="flex flex-col gap-2 border-t border-chrome-200/70 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <ol className="flex flex-wrap gap-x-3 gap-y-1 font-ge text-[0.72rem] font-bold uppercase tracking-[0.1em] text-ge-gray600">
            {tripBeats.map((beat, index) => (
              <li key={beat} className="inline-flex items-center gap-3">
                {index > 0 ? <span aria-hidden className="text-brand-500/50">
                  ·
                </span> : null}
                <span>{beat}</span>
              </li>
            ))}
          </ol>
          <a
            href="/services/transport#how-your-trip-runs"
            className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-gs-green underline decoration-brand-500/40 underline-offset-4"
          >
            How your trip runs
          </a>
        </div>
      </div>
    </GeSection>
  )
}
