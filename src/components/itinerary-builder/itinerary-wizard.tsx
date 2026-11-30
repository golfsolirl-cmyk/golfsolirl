import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, Copy, Printer, Share2 } from 'lucide-react'
import {
  EnquirySpamGuardFields,
  useEnquirySpamGuardState
} from '../enquiry-spam-guard-fields'
import { GeTermsAcceptanceField } from '../../pages/golf-experience/components/ge-terms-acceptance-field'
import {
  BEST_TIME_OPTIONS,
  CART_PREF_OPTIONS,
  COURSE_STYLE_OPTIONS,
  DURATION_OPTIONS,
  GOLFER_COUNT_OPTIONS,
  GROUP_KIND_OPTIONS,
  HANDICAP_OPTIONS,
  HOTEL_STARS_OPTIONS,
  IRISH_AIRPORTS,
  ITINERARY_STEPS,
  MAX_SQUAD_SIZE,
  FLEXIBLE_TRAVEL_MONTH_VALUE,
  ROUND_COUNT_OPTIONS,
  STAY_VIBE_OPTIONS,
  TEE_WINDOW_OPTIONS,
  clampSquadGolfers,
  clampSquadNonGolfers,
  getTravelMonthOptions
} from '../../lib/itinerary-builder/constants'
import {
  buildItineraryDays,
  needsMinibus,
  resolvePlanNights
} from '../../lib/itinerary-builder/build-days'
import { listItineraryCourses, listItineraryHotels } from '../../lib/itinerary-builder/catalog'
import { buildShareUrl, readPlanFromLocation } from '../../lib/itinerary-builder/encode-plan'
import { mergePinsFromSearch, readTripPins } from '../../lib/itinerary-builder/trip-pins'
import { buildItineraryEnquiryBody } from '../../lib/itinerary-builder/submit-payload'
import {
  createEmptyItineraryPlan,
  type ItineraryPlan,
  type ItineraryStepId
} from '../../lib/itinerary-builder/types'
import { RECAPTCHA_ACTIONS } from '../../lib/enquiry-spam-guard'
import { ENQUIRY_CONFLICT_EXISTING_PHONE, postWebsiteEnquiry } from '../../lib/post-enquiry-client'
import { CaptainNameFields } from '../captain-name-fields'
import {
  joinPersonFullName,
  preferredFirstNamePrefill,
  withPreferredFirstName
} from '../../lib/preferred-first-name'
import { itineraryStepTitle } from '../../lib/preferred-first-name-copy'
import { usePreferredFirstName } from '../../hooks/use-preferred-first-name'
import { validateMobilePhoneInput } from '../../lib/phone-mobile'
import { getStickyHeaderOffsetPx } from '../../lib/scroll-to-form-target'
import { TERMS_ACCEPTANCE_ERROR } from '../../lib/terms-acceptance'
import { pastDateErrorMessage, travelStartMinIso } from '../../lib/travel-date-bounds'
import {
  assertLogicalEnquiryFields,
  validateCaptainContact
} from '../../lib/form-logical-validation'
import { InlineFieldMessage } from '../inline-field-message'
import { cx } from '../../lib/utils'
import { TripWeatherCard } from '../trip-weather-card'
import { ChoiceTile } from './choice-tile'
import { DayTimeline } from './day-timeline'
import { ItineraryJourneyMapLazy } from './itinerary-journey-map-lazy'
import { ItineraryJourneySummary } from './itinerary-journey-summary'
import { ItineraryProgressBar } from './progress-bar'
import { buildItineraryJourney } from '../../lib/itinerary-builder/journey'

const labelClass = 'mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.12em] text-forest-800'
const inputClass =
  'min-h-[52px] w-full rounded-xl border border-ge-gray200 bg-white px-4 font-ge text-base text-gs-dark outline-none focus:border-gs-green focus:ring-2 focus:ring-gs-green/25'

type WizardStatus = 'editing' | 'submitting' | 'success' | 'error'

function stepIndex(id: ItineraryStepId): number {
  return ITINERARY_STEPS.findIndex((s) => s.id === id)
}

export function ItineraryWizard() {
  const { firstName: preferredFirstName } = usePreferredFirstName()
  const [plan, setPlan] = useState<ItineraryPlan>(() => createEmptyItineraryPlan())
  const [step, setStep] = useState<ItineraryStepId>('trip')
  const [status, setStatus] = useState<WizardStatus>('editing')
  const [error, setError] = useState<string | null>(null)
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [referenceId, setReferenceId] = useState<string | null>(null)
  const [shareCopied, setShareCopied] = useState(false)
  const [firstName, setFirstName] = useState(() => preferredFirstNamePrefill())
  const [surname, setSurname] = useState('')
  const [email, setEmail] = useState('')
  const [phone, setPhone] = useState('')
  const [bestTime, setBestTime] = useState<string>(BEST_TIME_OPTIONS[4])
  const [termsAccepted, setTermsAccepted] = useState(false)
  const { spamGuard, fieldsProps: spamFieldsProps } = useEnquirySpamGuardState(
    RECAPTCHA_ACTIONS.itineraryBuilder
  )
  const successRef = useRef<HTMLDivElement>(null)
  const wizardCardRef = useRef<HTMLDivElement>(null)
  const stepHeadingRef = useRef<HTMLHeadingElement>(null)
  const previousStepRef = useRef<ItineraryStepId>(step)
  const courses = useMemo(() => listItineraryCourses(), [])
  const hotels = useMemo(() => listItineraryHotels(), [])
  const days = useMemo(() => buildItineraryDays(plan), [plan])
  const journeyDays = useMemo(() => buildItineraryJourney(plan, days), [plan, days])
  const monthOptions = useMemo(() => getTravelMonthOptions(), [])
  const stepMeta = ITINERARY_STEPS[stepIndex(step)]!

  useEffect(() => {
    const fromShare = readPlanFromLocation(window.location.search, window.location.hash)
    const pins = mergePinsFromSearch(window.location.search)
    const stored = pins.courses.length || pins.hotels.length ? pins : readTripPins()
    const allowedMonths = new Set(getTravelMonthOptions().map((m) => m.value))

    setPlan((prev) => {
      const next = fromShare ? { ...fromShare } : { ...prev }
      if (stored.courses.length && (next.courseMode === 'suggest' || next.courses.length === 0)) {
        next.courses = stored.courses
        next.courseMode = 'pick'
        next.rounds = Math.max(next.rounds, Math.min(stored.courses.length, 6))
      }
      if (stored.hotels.length && (next.hotelMode === 'recommend' || !next.hotel)) {
        next.hotel = stored.hotels[0] ?? null
        next.hotelMode = next.hotel ? 'pick' : 'recommend'
      }
      if (!allowedMonths.has(next.whenMonth)) {
        next.whenMonth = FLEXIBLE_TRAVEL_MONTH_VALUE
      }
      return next
    })
  }, [])

  const patch = useCallback((partial: Partial<ItineraryPlan>) => {
    setPlan((prev) => {
      const next = { ...prev, ...partial }
      if (partial.golfers != null || partial.nonGolfers != null) {
        next.golfers = clampSquadGolfers(next.golfers, prev.golfers)
        next.nonGolfers = clampSquadNonGolfers(next.nonGolfers, next.golfers)
      }
      return next
    })
  }, [])

  useEffect(() => {
    if (monthOptions.some((m) => m.value === plan.whenMonth)) return
    patch({ whenMonth: FLEXIBLE_TRAVEL_MONTH_VALUE })
  }, [monthOptions, plan.whenMonth, patch])

  const focusStepHeading = useCallback(() => {
    const heading = stepHeadingRef.current
    if (!heading) return
    try {
      heading.focus({ preventScroll: true })
    } catch {
      heading.focus()
    }
  }, [])

  useEffect(() => {
    if (typeof window === 'undefined') return
    const hash = window.location.hash.replace(/^#/, '')
    if (hash !== 'itinerary-step-the-trip' && hash !== 'the-trip') return
    const run = () => {
      const el =
        document.getElementById('itinerary-step-the-trip') ||
        document.querySelector<HTMLElement>('[data-itinerary-step-heading="the-trip"]')
      if (!el) return
      const top = el.getBoundingClientRect().top + window.scrollY - getStickyHeaderOffsetPx()
      window.scrollTo({ top: Math.max(0, top), behavior: 'smooth' })
      focusStepHeading()
    }
    const t = window.setTimeout(run, 80)
    return () => window.clearTimeout(t)
  }, [focusStepHeading])

  const scrollStepHeadingIntoView = useCallback(() => {
    const wizardCard = wizardCardRef.current
    const heading = stepHeadingRef.current
    if (!wizardCard || !heading || typeof window === 'undefined') {
      focusStepHeading()
      return
    }

    const stickyOffset = getStickyHeaderOffsetPx()
    const wizardTop = wizardCard.getBoundingClientRect().top

    if (wizardTop < stickyOffset) {
      const targetTop = heading.getBoundingClientRect().top + window.scrollY - stickyOffset
      window.scrollTo({ top: Math.max(0, targetTop), behavior: 'smooth' })
    }

    focusStepHeading()
  }, [focusStepHeading])

  useEffect(() => {
    if (previousStepRef.current === step) return
    previousStepRef.current = step
    window.requestAnimationFrame(scrollStepHeadingIntoView)
  }, [scrollStepHeadingIntoView, step])

  const go = (id: ItineraryStepId) => {
    setStep(id)
    setError(null)
  }

  const next = () => {
    const idx = stepIndex(step)
    if (idx < ITINERARY_STEPS.length - 1) go(ITINERARY_STEPS[idx + 1]!.id)
  }

  const back = () => {
    const idx = stepIndex(step)
    if (idx > 0) go(ITINERARY_STEPS[idx - 1]!.id)
  }

  const validateStep = (): string | null => {
    if (step === 'trip') {
      if (!plan.groupKind) return 'Pick who you’re travelling with.'
      if (!plan.duration) return 'How long are you thinking?'
      if (!plan.departureAirport) return 'Which Irish airport are you flying from?'
      if (!plan.handicapMix) return 'Roughly what’s the handicap mix?'
    }
    if (step === 'golf') {
      if (!plan.courseStyle) return 'What kind of courses do you fancy?'
      if (plan.courseMode === 'pick' && plan.courses.length === 0) {
        return 'Pick at least one course, or choose “You pick for us”.'
      }
      if (!plan.teeWindow) return 'Preferred tee-time window?'
    }
    if (step === 'base') {
      if (!plan.stayVibe) return 'Where do you want to base yourselves?'
      if (plan.hotelMode === 'pick' && !plan.hotel) {
        return 'Pick a hotel, or choose “Recommend one”.'
      }
    }
    return null
  }

  const onContinue = () => {
    const msg = validateStep()
    if (msg) {
      setError(msg)
      return
    }
    next()
  }

  const copyShare = async () => {
    const url = buildShareUrl(plan)
    try {
      await navigator.clipboard.writeText(url)
      setShareCopied(true)
      window.setTimeout(() => setShareCopied(false), 2200)
    } catch {
      window.prompt('Copy this link to share your plan:', url)
    }
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.ibShareUrl = url
    }
  }

  const onSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const contact = validateCaptainContact({
      firstName,
      surname,
      email,
      phoneWhatsApp: phone,
      validatePhone: validateMobilePhoneInput
    })
    if (!contact.ok) {
      setError(contact.message)
      setStatus('error')
      return
    }
    const name = joinPersonFullName(contact.firstName ?? firstName, contact.surname ?? surname)
    const mail = contact.email ?? email.trim()
    const mobile = phone.trim()
    if (plan.travelDateFrom.trim()) {
      const past = pastDateErrorMessage(plan.travelDateFrom.trim())
      if (past) {
        setError(past)
        setStatus('error')
        return
      }
    }
    if (!termsAccepted) {
      setError(TERMS_ACCEPTANCE_ERROR)
      setStatus('error')
      return
    }

    setStatus('submitting')
    setError(null)
    setErrorCode(null)

    try {
      const guard = await spamGuard()
      const body = buildItineraryEnquiryBody({
        plan,
        fullName: name,
        email: mail,
        phoneWhatsApp: mobile,
        bestTimeToCall: bestTime,
        spamGuard: guard
      })
      const fields =
        body.formPayload && typeof body.formPayload === 'object' && body.formPayload.fields
          ? (body.formPayload.fields as Record<string, unknown>)
          : {}
      const logical = assertLogicalEnquiryFields(fields)
      if (!logical.ok) {
        setStatus('error')
        setError(logical.message)
        return
      }

      const result = await postWebsiteEnquiry(body)
      if (!result.ok) {
        setStatus('error')
        setError(result.message)
        setErrorCode(result.code ?? null)
        return
      }
      setReferenceId(result.referenceId ?? null)
      setStatus('success')
      window.requestAnimationFrame(() => {
        successRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      })
    } catch (err) {
      setStatus('error')
      setError(err instanceof Error ? err.message : 'Could not send your plan. Please try again.')
    }
  }

  if (status === 'success') {
    return (
      <div ref={successRef} className="ib-success rounded-[1.75rem] border border-gs-green/20 bg-white p-5 shadow-[0_20px_50px_rgba(6,59,42,0.1)] sm:p-8">
        <div className="flex items-start gap-3">
          <CheckCircle2 className="mt-0.5 h-8 w-8 shrink-0 text-gs-green" aria-hidden />
          <div>
            <p className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.14em] text-gs-green">
              Plan received
            </p>
            <h2 className="mt-1 font-ge text-2xl font-extrabold text-gs-dark sm:text-3xl">
              {withPreferredFirstName(
                preferredFirstName,
                (name) => `Thanks, ${name} — we’ve got your trip sketch`,
                'Thanks — we’ve got your trip sketch'
              )}
            </h2>
            <p className="mt-2 font-ge text-base leading-7 text-ge-gray600">
              Our Irish desk will shape tee times and hotels around this brief. Nothing is booked or charged yet.
            </p>
            {referenceId ? (
              <p className="mt-3 font-ge text-sm font-bold text-gs-dark">
                Reference: <span className="font-mono text-gs-green">{referenceId}</span>
              </p>
            ) : null}
          </div>
        </div>
        <div className="mt-6 space-y-5">
          <h3 className="font-ge text-lg font-extrabold text-gs-dark">Your trip at a glance</h3>
          <DayTimeline days={days} className="mt-3" />
          <ItineraryJourneyMapLazy plan={plan} days={days} firstName={preferredFirstName} />
          <ItineraryJourneySummary
            days={journeyDays}
            firstName={preferredFirstName}
            className="print:block"
          />
        </div>
        <div className="mt-6 flex flex-wrap gap-3 print:hidden">
          <a
            href="/"
            className="inline-flex min-h-12 items-center justify-center rounded-full bg-gs-green px-5 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] text-white"
          >
            Back to home
          </a>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border-2 border-gs-green/30 bg-white px-5 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] text-gs-green"
          >
            <Printer className="h-4 w-4" aria-hidden />
            Print plan
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="ib-wizard">
      <ItineraryProgressBar
        stepId={step}
        onJump={(id) => {
          if (stepIndex(id) <= stepIndex(step)) go(id)
        }}
      />

      <div
        ref={wizardCardRef}
        className="mt-6 rounded-[1.75rem] border border-gs-green/15 bg-white p-4 shadow-[0_20px_50px_rgba(6,59,42,0.08)] sm:p-7"
      >
        <div
          id={step === 'trip' ? 'itinerary-step-the-trip' : undefined}
          data-itinerary-step={step}
          data-itinerary-step-heading={step === 'trip' ? 'the-trip' : undefined}
          className="scroll-mt-header"
        >
          <p className="font-ge text-[0.7rem] font-extrabold uppercase tracking-[0.14em] text-[#b8923a]">
            {stepMeta.progressLabel}
          </p>
          <h2
            ref={stepHeadingRef}
            tabIndex={-1}
            className="mt-1 font-ge text-[1.55rem] font-extrabold tracking-tight text-gs-dark outline-none sm:text-[1.85rem]"
          >
            {itineraryStepTitle(step, stepMeta.title, preferredFirstName)}
          </h2>
        </div>
        <p className="mt-2 max-w-2xl font-ge text-[1.02rem] leading-7 text-ge-gray600">{stepMeta.lead}</p>

        {error ? (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 font-ge text-sm text-rose-800" role="alert">
            {error}
            {errorCode === ENQUIRY_CONFLICT_EXISTING_PHONE ? (
              <p className="mt-2">
                We already have a trip desk for this number —{' '}
                <a href="/portal" className="font-bold underline">
                  sign in to continue
                </a>
                .
              </p>
            ) : null}
          </div>
        ) : null}

        <div className="mt-6">
          {step === 'trip' ? (
            <div className="space-y-7">
              <fieldset>
                <legend className={labelClass}>Who’s going?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {GROUP_KIND_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.groupKind === opt.id}
                      label={opt.label}
                      hint={opt.hint}
                      onSelect={() => patch({ groupKind: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className={labelClass}>How many golfers? (max {MAX_SQUAD_SIZE})</span>
                  <select
                    className={inputClass}
                    value={plan.golfers}
                    onChange={(e) => patch({ golfers: Number(e.target.value) })}
                  >
                    {GOLFER_COUNT_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n} golfer{n === 1 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span className={labelClass}>
                    Any non-golfers? (squad max {MAX_SQUAD_SIZE})
                  </span>
                  <select
                    className={inputClass}
                    value={Math.min(plan.nonGolfers, Math.max(0, MAX_SQUAD_SIZE - plan.golfers))}
                    onChange={(e) => patch({ nonGolfers: Number(e.target.value) })}
                  >
                    {Array.from(
                      { length: Math.max(0, MAX_SQUAD_SIZE - plan.golfers) + 1 },
                      (_, i) => i
                    ).map((n) => (
                      <option key={n} value={n}>
                        {n === 0 ? 'None' : `${n} non-golfer${n === 1 ? '' : 's'}`}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <label>
                <span className={labelClass}>When are you thinking?</span>
                <select
                  className={inputClass}
                  value={plan.whenMonth}
                  onChange={(e) => patch({ whenMonth: e.target.value })}
                >
                  {monthOptions.map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </label>

              <label>
                <span className={labelClass}>Arrival / week start (optional)</span>
                <input
                  type="date"
                  className={inputClass}
                  min={travelStartMinIso()}
                  value={plan.travelDateFrom}
                  onChange={(e) => patch({ travelDateFrom: e.target.value })}
                />
                {plan.travelDateFrom.trim() && pastDateErrorMessage(plan.travelDateFrom.trim()) ? (
                  <InlineFieldMessage>
                    {pastDateErrorMessage(plan.travelDateFrom.trim()) ?? ''}
                  </InlineFieldMessage>
                ) : null}
                <span className="mt-1.5 block font-ge text-sm text-ge-gray500">
                  Add dates and we’ll show the Costa del Sol weather before you send.
                </span>
              </label>

              <fieldset>
                <legend className={labelClass}>How long?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {DURATION_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.duration === opt.id}
                      label={opt.label}
                      hint={opt.hint}
                      onSelect={() => patch({ duration: opt.id })}
                    />
                  ))}
                </div>
                {plan.duration === 'custom' ? (
                  <label className="mt-3 block max-w-xs">
                    <span className={labelClass}>Nights</span>
                    <input
                      type="number"
                      min={2}
                      max={14}
                      className={inputClass}
                      value={plan.customNights}
                      onChange={(e) => patch({ customNights: Number(e.target.value) || 5 })}
                    />
                  </label>
                ) : null}
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Departure airport (Ireland) → Málaga AGP</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {IRISH_AIRPORTS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.departureAirport === opt.id}
                      label={opt.label}
                      onSelect={() => patch({ departureAirport: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Group’s standard</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {HANDICAP_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.handicapMix === opt.id}
                      label={opt.label}
                      hint={opt.hint}
                      onSelect={() => patch({ handicapMix: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>
            </div>
          ) : null}

          {step === 'golf' ? (
            <div className="space-y-7">
              <div className="grid gap-4 sm:grid-cols-2">
                <label>
                  <span className={labelClass}>How many rounds?</span>
                  <select
                    className={inputClass}
                    value={plan.rounds}
                    onChange={(e) => patch({ rounds: Number(e.target.value) })}
                  >
                    {ROUND_COUNT_OPTIONS.map((n) => (
                      <option key={n} value={n}>
                        {n} round{n === 1 ? '' : 's'}
                      </option>
                    ))}
                  </select>
                </label>
                <div>
                  <span className={labelClass}>Rest days</span>
                  <div className="mt-2 grid grid-cols-2 gap-2">
                    <ChoiceTile
                      selected={plan.includeRestDays}
                      label="Build in rest days"
                      hint="We’ll leave gaps between rounds"
                      onSelect={() => patch({ includeRestDays: true })}
                    />
                    <ChoiceTile
                      selected={!plan.includeRestDays}
                      label="Pack the golf"
                      hint="Play most days"
                      onSelect={() => patch({ includeRestDays: false })}
                    />
                  </div>
                </div>
              </div>

              <fieldset>
                <legend className={labelClass}>What kind of courses?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {COURSE_STYLE_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.courseStyle === opt.id}
                      label={opt.label}
                      hint={opt.hint}
                      onSelect={() => patch({ courseStyle: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Pick courses — or leave it to us</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <ChoiceTile
                    selected={plan.courseMode === 'suggest'}
                    label="You pick for us"
                    hint="We’ll match courses to the group"
                    onSelect={() => patch({ courseMode: 'suggest', courses: [] })}
                  />
                  <ChoiceTile
                    selected={plan.courseMode === 'pick'}
                    label="I’ll pick from the list"
                    hint="Tap the courses you fancy"
                    onSelect={() => patch({ courseMode: 'pick' })}
                  />
                </div>
                {plan.courseMode === 'pick' ? (
                  <div className="mt-3 grid max-h-[22rem] gap-2 overflow-y-auto rounded-2xl border border-ge-gray100 bg-[#faf8f4] p-3 sm:grid-cols-2">
                    {courses.map((c) => {
                      const selected = plan.courses.includes(c.name)
                      return (
                        <ChoiceTile
                          key={c.id}
                          selected={selected}
                          label={c.name}
                          hint={c.area}
                          onSelect={() =>
                            patch({
                              courses: selected
                                ? plan.courses.filter((n) => n !== c.name)
                                : [...plan.courses, c.name]
                            })
                          }
                        />
                      )
                    })}
                  </div>
                ) : null}
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Preferred tee times</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {TEE_WINDOW_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.teeWindow === opt.id}
                      label={opt.label}
                      hint={opt.hint}
                      onSelect={() => patch({ teeWindow: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Buggies or trolleys?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {CART_PREF_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.cartPref === opt.id}
                      label={opt.label}
                      onSelect={() => patch({ cartPref: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Group competition / prizegiving?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <ChoiceTile
                    selected={plan.groupCompetition}
                    label="Yes — keep score"
                    hint="Society stableford / prizegiving night"
                    onSelect={() => patch({ groupCompetition: true, prizegiving: true })}
                  />
                  <ChoiceTile
                    selected={!plan.groupCompetition}
                    label="No — just play"
                    hint="Friendly golf, no formal competition"
                    onSelect={() => patch({ groupCompetition: false })}
                  />
                </div>
              </fieldset>
            </div>
          ) : null}

          {step === 'base' ? (
            <div className="space-y-7">
              <fieldset>
                <legend className={labelClass}>Where do you want to stay?</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-3">
                  {STAY_VIBE_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.stayVibe === opt.id}
                      label={opt.label}
                      hint={opt.hint}
                      onSelect={() => patch({ stayVibe: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Hotel style / stars</legend>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {HOTEL_STARS_OPTIONS.map((opt) => (
                    <ChoiceTile
                      key={opt.id}
                      selected={plan.hotelStars === opt.id}
                      label={opt.label}
                      onSelect={() => patch({ hotelStars: opt.id })}
                    />
                  ))}
                </div>
              </fieldset>

              <fieldset>
                <legend className={labelClass}>Pick a hotel — or let us recommend</legend>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  <ChoiceTile
                    selected={plan.hotelMode === 'recommend'}
                    label="Recommend one"
                    hint="We’ll match base to the golf"
                    onSelect={() => patch({ hotelMode: 'recommend', hotel: null })}
                  />
                  <ChoiceTile
                    selected={plan.hotelMode === 'pick'}
                    label="I’ll pick a hotel"
                    hint="From our Costa del Sol list"
                    onSelect={() => patch({ hotelMode: 'pick' })}
                  />
                </div>
                {plan.hotelMode === 'pick' ? (
                  <div className="mt-3 grid max-h-[22rem] gap-2 overflow-y-auto rounded-2xl border border-ge-gray100 bg-[#faf8f4] p-3 sm:grid-cols-2">
                    {hotels
                      .filter((h) => plan.hotelStars === 'any' || String(h.stars) === plan.hotelStars)
                      .map((h) => (
                        <ChoiceTile
                          key={h.id}
                          selected={plan.hotel === h.name}
                          label={h.name}
                          hint={`${h.stars}★ · ${h.area}`}
                          onSelect={() => patch({ hotel: h.name })}
                        />
                      ))}
                  </div>
                ) : null}
              </fieldset>
            </div>
          ) : null}

          {step === 'transfers' ? (
            <div className="space-y-4">
              <p className="font-ge text-[0.95rem] leading-6 text-ge-gray600">
                Meet &amp; Greet by Irish drivers at Arrivals — tap what you need. From group size we
                {needsMinibus(plan) ? (
                  <strong className="text-gs-dark"> expect an 8-seater / minibus</strong>
                ) : (
                  <strong className="text-gs-dark"> can usually keep it to a standard vehicle</strong>
                )}
                .
              </p>
              {(
                [
                  ['meetAndGreet', 'Meet & Greet at Arrivals', 'Irish drivers waiting airside / arrivals'],
                  ['airportHotelTransfer', 'Airport → hotel transfer', 'Straight to your base after landing'],
                  ['courseTransfers', 'Transfers to every round', 'Hotel ↔ course for each tee time'],
                  ['returnAirport', 'Return to the airport', 'Check-out to AGP for the flight home'],
                  ['clubTransport', 'Club / bag transport help', 'Bags handled with the group moves'],
                  ['nightsOutTransfers', 'Nights-out transfers', 'Evening runs into town / back']
                ] as const
              ).map(([key, label, hint]) => (
                <ChoiceTile
                  key={key}
                  selected={Boolean(plan[key])}
                  label={label}
                  hint={hint}
                  onSelect={() => patch({ [key]: !plan[key] })}
                />
              ))}
            </div>
          ) : null}

          {step === 'extras' ? (
            <div className="space-y-4">
              {(
                [
                  ['clubHire', 'Club hire', 'Sets for anyone travelling light'],
                  ['groupDinner', 'Group dinner', 'One organised night out for the table'],
                  ['prizegiving', 'Prizegiving night', 'Society prizes and speeches']
                ] as const
              ).map(([key, label, hint]) => (
                <ChoiceTile
                  key={key}
                  selected={Boolean(plan[key])}
                  label={label}
                  hint={hint}
                  onSelect={() => patch({ [key]: !plan[key] })}
                />
              ))}
              <label>
                <span className={labelClass}>Extra nights (optional)</span>
                <select
                  className={inputClass}
                  value={plan.extraNights}
                  onChange={(e) => patch({ extraNights: Number(e.target.value) })}
                >
                  {[0, 1, 2, 3, 4, 5].map((n) => (
                    <option key={n} value={n}>
                      {n === 0 ? 'None' : `${n} extra night${n === 1 ? '' : 's'}`}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className={labelClass}>Anything else we should know?</span>
                <textarea
                  className={cx(inputClass, 'min-h-[7rem] py-3')}
                  value={plan.notes}
                  onChange={(e) => patch({ notes: e.target.value.slice(0, 800) })}
                  placeholder="Dietary needs, birthdays, must-play courses, flight times…"
                />
              </label>
            </div>
          ) : null}

          {step === 'glance' ? (
            <div className="space-y-5">
              <div className="rounded-2xl border border-gs-green/15 bg-[#faf8f4] p-4 sm:p-5">
                <p className="font-ge text-sm font-semibold text-gs-dark">
                  {plan.golfers} golfers
                  {plan.nonGolfers ? ` · ${plan.nonGolfers} non-golfers` : ''} · {resolvePlanNights(plan)}{' '}
                  nights · {plan.rounds} rounds
                </p>
                <p className="mt-1 font-ge text-sm text-ge-gray500">
                  No prices here — this is your brief for the desk.
                </p>
              </div>
              <DayTimeline days={days} />
              <ItineraryJourneyMapLazy plan={plan} days={days} firstName={preferredFirstName} />
              <ItineraryJourneySummary
                days={journeyDays}
                firstName={preferredFirstName}
                className="hidden print:block"
              />
              <div className="flex flex-wrap gap-2 print:hidden">
                {(
                  [
                    ['trip', 'Edit trip'],
                    ['golf', 'Edit golf'],
                    ['base', 'Edit base'],
                    ['transfers', 'Edit transfers'],
                    ['extras', 'Edit extras']
                  ] as const
                ).map(([id, label]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => go(id)}
                    className="rounded-full border border-gs-green/25 bg-white px-3 py-1.5 font-ge text-[0.72rem] font-bold text-gs-green hover:bg-[#e8f2ec]"
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="flex flex-col gap-2 sm:flex-row print:hidden">
                <button
                  type="button"
                  onClick={() => void copyShare()}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-gs-green/30 bg-white px-4 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.1em] text-gs-green"
                >
                  {shareCopied ? <Copy className="h-4 w-4" /> : <Share2 className="h-4 w-4" />}
                  {shareCopied ? 'Link copied' : 'Copy share link'}
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full border-2 border-gs-green/30 bg-white px-4 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.1em] text-gs-green"
                >
                  <Printer className="h-4 w-4" />
                  Print / save PDF
                </button>
              </div>
            </div>
          ) : null}

          {step === 'details' ? (
            <form className="relative space-y-4" onSubmit={(e) => void onSubmit(e)} noValidate>
              <EnquirySpamGuardFields {...spamFieldsProps} />
              <CaptainNameFields
                firstName={firstName}
                surname={surname}
                onFirstNameChange={setFirstName}
                onSurnameChange={setSurname}
                labelClass={labelClass}
                inputClass={inputClass}
                idPrefix="itinerary"
                required
              />
              <label>
                <span className={labelClass}>Email</span>
                <input className={inputClass} type="email" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="email" required />
              </label>
              <label>
                <span className={labelClass}>WhatsApp / phone</span>
                <input className={inputClass} type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" required />
              </label>
              <label>
                <span className={labelClass}>Best time to call</span>
                <select className={inputClass} value={bestTime} onChange={(e) => setBestTime(e.target.value)}>
                  {BEST_TIME_OPTIONS.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </label>
              <GeTermsAcceptanceField
                checked={termsAccepted}
                onChange={(checked) => {
                  setTermsAccepted(checked)
                  if (checked && error === TERMS_ACCEPTANCE_ERROR) {
                    setError(null)
                    if (status === 'error') setStatus('editing')
                  }
                }}
                id="itinerary-terms"
              />
              <TripWeatherCard
                start={plan.travelDateFrom}
                nights={resolvePlanNights(plan)}
                area={plan.hotel || 'Marbella'}
              />
              <button
                type="submit"
                disabled={status === 'submitting' || !termsAccepted}
                className="inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-[#d4a843] px-5 font-ge text-[0.8rem] font-extrabold uppercase tracking-[0.12em] text-[#062016] shadow-[0_10px_24px_rgba(8,46,35,0.18)] disabled:opacity-60"
              >
                {status === 'submitting' ? 'Sending…' : 'Send my trip plan'}
                <ArrowRight className="h-4 w-4" aria-hidden />
              </button>
            </form>
          ) : null}
        </div>

        {step !== 'details' ? (
          <div className="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between print:hidden">
            <button
              type="button"
              onClick={back}
              disabled={step === 'trip'}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full border border-ge-gray200 bg-white px-5 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.1em] text-gs-dark disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" aria-hidden />
              Back
            </button>
            <button
              type="button"
              onClick={onContinue}
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-gs-green px-6 font-ge text-[0.78rem] font-extrabold uppercase tracking-[0.12em] text-white shadow-[0_10px_24px_rgba(6,59,42,0.2)]"
            >
              {step === 'glance' ? 'Your details' : 'Continue'}
              <ArrowRight className="h-4 w-4" aria-hidden />
            </button>
          </div>
        ) : (
          <div className="mt-6 print:hidden">
            <button
              type="button"
              onClick={back}
              className="inline-flex min-h-11 items-center gap-2 font-ge text-sm font-bold text-gs-green"
            >
              <ArrowLeft className="h-4 w-4" />
              Back to your trip
            </button>
          </div>
        )}
      </div>
    </div>
  )
}
