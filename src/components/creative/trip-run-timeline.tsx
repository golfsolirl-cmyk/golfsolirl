import { TRANSFER_FLEET_PHOTOS } from '../../data/transfer-fleet-photos'
import { cx } from '../../lib/utils'

export type TripTimelineVariant = 'full' | 'compact'

interface TimelineStep {
  readonly title: string
  readonly body: string
  readonly imageSrc?: string
  readonly imageAlt?: string
}

function fleetByCaption(caption: string) {
  return TRANSFER_FLEET_PHOTOS.find((p) => p.caption === caption)
}

const arrivals = fleetByCaption('Arrivals pickup')
const bags = fleetByCaption('Bags at the kerb')
const clubhouse = fleetByCaption('At the clubhouse')
const vanToBuggy = fleetByCaption('Van to buggy')
const sunset = fleetByCaption('Last-light drop-off')
const lineup = fleetByCaption('Sunny fleet lineup')

const STEPS: readonly TimelineStep[] = [
  {
    title: 'WhatsApp first',
    body: 'Share dates, headcount and rough area. We reply from Ireland with clear next steps.'
  },
  {
    title: 'Quote',
    body: 'A tailored outline for transfers, tee times and accommodation — no public price list.'
  },
  {
    title: 'Booking',
    body: 'Confirm the plan, hold the pieces that matter, and keep one desk across the week.'
  },
  {
    title: 'Meet & Greet at Arrivals',
    body: 'Irish drivers meet you at Málaga Arrivals with space for travel covers.',
    imageSrc: arrivals?.src,
    imageAlt: arrivals?.alt
  },
  {
    title: 'Hotel drop',
    body: 'Private transfer to your base — bags at the kerb, not a scramble for taxis.',
    imageSrc: bags?.src,
    imageAlt: bags?.alt
  },
  {
    title: 'Transfers to each tee time',
    body: 'Hotel-to-course runs timed to your tee sheet so the society stays together.',
    imageSrc: clubhouse?.src ?? vanToBuggy?.src,
    imageAlt: clubhouse?.alt ?? vanToBuggy?.alt
  },
  {
    title: 'Nights out',
    body: 'Evenings free for dinner and a walk — we can help arrange a competition-night room if you ask.'
  },
  {
    title: 'Run back to AGP',
    body: 'Final transfer timed to your flight home.',
    imageSrc: sunset?.src ?? lineup?.src,
    imageAlt: sunset?.alt ?? lineup?.alt
  }
]

export function TripRunTimeline({
  variant = 'full',
  className,
  id = 'how-your-trip-runs'
}: {
  readonly variant?: TripTimelineVariant
  readonly className?: string
  readonly id?: string
}) {
  const steps = variant === 'compact' ? STEPS.filter((_, i) => [0, 3, 5, 7].includes(i)) : STEPS

  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cx(
        'border-t border-chrome-200/80',
        variant === 'compact' ? 'bg-cream/70 py-10 sm:py-12' : 'bg-white py-14 sm:py-16',
        className
      )}
    >
      <div className="mx-auto max-w-[920px] px-5 sm:px-8">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
          How your trip runs
        </p>
        <h2
          id={`${id}-heading`}
          className="mt-2 font-ge text-[1.45rem] font-extrabold leading-tight text-gs-dark sm:text-[1.7rem]"
        >
          {variant === 'compact' ? 'From WhatsApp to Arrivals — and home again' : 'A calm week, start to finish'}
        </h2>
        <p className="mt-3 max-w-[38rem] font-ge text-base leading-7 text-ge-gray600">
          One desk from the first message through Meet &amp; Greet, tee-time transfers, and the run back to
          Málaga Airport.
        </p>

        <ol className="mt-8 space-y-0">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className={cx(
                'relative grid gap-4 border-l border-brand-500/30 pl-6 sm:grid-cols-[minmax(0,1fr)_minmax(0,11rem)] sm:gap-8',
                index < steps.length - 1 ? 'pb-8' : 'pb-1'
              )}
            >
              <span
                aria-hidden
                className="absolute -left-[0.4rem] top-1.5 h-3 w-3 rounded-full bg-gs-green ring-4 ring-white"
              />
              <div>
                <p className="font-ge text-[0.65rem] font-bold uppercase tracking-[0.14em] text-ge-gray500">
                  Step {String(index + 1).padStart(2, '0')}
                </p>
                <h3 className="mt-1 font-ge text-lg font-extrabold text-gs-dark">{step.title}</h3>
                <p className="mt-1.5 font-ge text-[0.95rem] leading-6 text-ge-gray600">{step.body}</p>
              </div>
              {variant === 'full' && step.imageSrc ? (
                <div className="overflow-hidden rounded-2xl bg-ge-gray50 ring-1 ring-gs-dark/8">
                  <img
                    src={step.imageSrc}
                    alt={step.imageAlt ?? ''}
                    loading="lazy"
                    decoding="async"
                    className="aspect-[4/3] h-full w-full object-cover"
                  />
                </div>
              ) : null}
            </li>
          ))}
        </ol>

        {variant === 'compact' ? (
          <p className="mt-6">
            <a
              href="/services/transport#how-your-trip-runs"
              className="font-ge text-sm font-bold text-gs-green underline decoration-brand-500/40 underline-offset-4"
            >
              See the full trip timeline
            </a>
          </p>
        ) : null}
      </div>
    </section>
  )
}
