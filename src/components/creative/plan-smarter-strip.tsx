import { ArrowRight } from 'lucide-react'
import { GeSection } from '../../pages/golf-experience/components/ge-section'

const LINKS = [
  { label: 'Trip map', href: '/trip-map' },
  { label: 'Compare', href: '/compare' },
  { label: 'Society hub', href: '/society-organisers' },
  { label: 'Plan your trip', href: '/plan-your-trip' }
] as const

/** Compact homepage teaser — one quiet row, no stacked marketing sections. */
export function PlanSmarterStrip() {
  return (
    <GeSection background="white" className="border-t border-chrome-200/70 py-7 sm:py-8" id="plan-smarter">
      <div className="mx-auto flex max-w-[920px] flex-col gap-4 px-5 sm:flex-row sm:items-center sm:justify-between sm:px-8">
        <div className="max-w-[28rem]">
          <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
            Plan smarter
          </p>
          <p className="mt-1.5 font-ge text-[0.95rem] leading-6 text-ge-gray600">
            Map the corridor, compare courses or hotels, and sketch a society week — then send us the dates.
          </p>
        </div>
        <nav aria-label="Plan smarter tools" className="flex flex-wrap gap-x-4 gap-y-2">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="inline-flex items-center gap-1 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-gs-dark underline decoration-brand-500/35 underline-offset-4 hover:text-gs-green"
            >
              {link.label}
              <ArrowRight className="h-3.5 w-3.5" aria-hidden />
            </a>
          ))}
        </nav>
      </div>
    </GeSection>
  )
}
