import { useEffect, useRef, useState, type FormEvent } from 'react'
import { AnimatePresence,  m  } from 'framer-motion'
import { ChevronDown, Hotel, MapPin, PlaneLanding, Sparkles, X } from 'lucide-react'
import { TimeOfDayField } from '../../../components/time-of-day-field'
import { normalizeTimeOfDay } from '../../../lib/time-of-day'
import { cx } from '../../../lib/utils'
import { WEBSITE_ENQUIRY_FORM } from '../../../lib/enquiry-form-registry'
import { ENQUIRY_CONFLICT_EXISTING_PHONE, postWebsiteEnquiry } from '../../../lib/post-enquiry-client'
import { validateMobilePhoneInput } from '../../../lib/phone-mobile'
import {
  assertLogicalEnquiryFields,
  validateCaptainContact
} from '../../../lib/form-logical-validation'
import { CaptainNameFields } from '../../../components/captain-name-fields'
import {
  joinPersonFullName,
  preferredFirstNamePrefill
} from '../../../lib/preferred-first-name'
import { TERMS_ACCEPTANCE_ERROR, termsAcceptanceFormFields } from '../../../lib/terms-acceptance'
import { alreadyBookedHotelCopy } from '../data/copy'
import { GeTermsAcceptanceField } from './ge-terms-acceptance-field'

type TravelMode = 'flight' | 'arrived'

const STORAGE_KEY = 'golfSolTripFlightPrefill'
const NAME_ID_PREFIX = 'already-booked'

export function GeAlreadyBookedFlightPanel() {
  const [open, setOpen] = useState(false)
  const [firstName, setFirstName] = useState(() => preferredFirstNamePrefill())
  const [surname, setSurname] = useState('')
  const [email, setEmail] = useState('')
  const [mobile, setMobile] = useState('')
  const [travelMode, setTravelMode] = useState<TravelMode | null>(null)
  const [flightNo, setFlightNo] = useState('')
  const [arrivalTime, setArrivalTime] = useState('')
  const [collectionTime, setCollectionTime] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const flightFieldRef = useRef<HTMLInputElement>(null)
  const collectionFieldRef = useRef<HTMLSelectElement>(null)

  useEffect(() => {
    if (!open) return
    const id = window.setTimeout(() => {
      document.getElementById(`${NAME_ID_PREFIX}-first-name`)?.focus()
    }, 280)
    return () => window.clearTimeout(id)
  }, [open])

  useEffect(() => {
    if (travelMode === 'flight') {
      const t = window.setTimeout(() => flightFieldRef.current?.focus(), 80)
      return () => window.clearTimeout(t)
    }
    if (travelMode === 'arrived') {
      const t = window.setTimeout(() => collectionFieldRef.current?.focus(), 80)
      return () => window.clearTimeout(t)
    }
    return undefined
  }, [travelMode])

  const setMode = (mode: TravelMode) => {
    setError(null)
    setTravelMode(mode)
    if (mode === 'flight') {
      setCollectionTime('')
    } else {
      setFlightNo('')
      setArrivalTime('')
    }
  }

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    const contact = validateCaptainContact({
      firstName,
      surname,
      email,
      phoneWhatsApp: mobile,
      validatePhone: validateMobilePhoneInput
    })
    if (!contact.ok) {
      setError(contact.message)
      return
    }
    const name = joinPersonFullName(contact.firstName ?? firstName, contact.surname ?? surname)
    const mail = contact.email ?? email.trim().toLowerCase()
    const phone = mobile.trim()
    if (!travelMode) {
      setError(alreadyBookedHotelCopy.modeRequiredError)
      return
    }
    const arrivalHhmm = normalizeTimeOfDay(arrivalTime)
    const collectionHhmm = normalizeTimeOfDay(collectionTime)
    if (travelMode === 'flight') {
      if (!flightNo.trim() || !arrivalHhmm) {
        setError('Add your flight number and expected landing time (local).')
        return
      }
    } else if (!collectionHhmm) {
      setError('Choose when you would like to be collected.')
      return
    }
    if (!termsAccepted) {
      setError(TERMS_ACCEPTANCE_ERROR)
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      const base = {
        fullName: name,
        email: mail,
        mobile: phone,
        travelMode,
        savedAt: new Date().toISOString()
      }
      const payload =
        travelMode === 'flight'
          ? { ...base, flightNo: flightNo.trim(), arrivalTime: arrivalHhmm, collectionTime: '' }
          : { ...base, flightNo: '', arrivalTime: '', collectionTime: collectionHhmm }

      sessionStorage.setItem(STORAGE_KEY, JSON.stringify(payload))

      const interest =
        travelMode === 'flight'
          ? [
              'HOMEPAGE — hotel already booked arrival snapshot',
              `Travel mode: Flight number`,
              `Flight number: ${flightNo.trim()}`,
              `Expected landing time: ${arrivalHhmm}`
            ].join('\n')
          : [
              'HOMEPAGE — hotel already booked arrival snapshot',
              `Travel mode: Already arrived`,
              `Collection time: ${collectionHhmm}`
            ].join('\n')

      const formFields: Record<string, string> =
        travelMode === 'flight'
          ? {
              'Travel mode': 'Flight number',
              'Flight number': flightNo.trim(),
              'Expected landing time': arrivalHhmm,
              'Arrival time': arrivalHhmm
            }
          : {
              'Travel mode': 'Already arrived',
              'Collection time': collectionHhmm
            }
      const logical = assertLogicalEnquiryFields(formFields)
      if (!logical.ok) {
        setSubmitting(false)
        setError(logical.message)
        return
      }

      const result = await postWebsiteEnquiry({
        fullName: name,
        email: mail,
        phoneWhatsApp: phone,
        interest,
        bestTimeToCall: travelMode === 'flight' ? `Landing: ${arrivalHhmm}` : `Collection: ${collectionHhmm}`,
        formPayload: {
          form: WEBSITE_ENQUIRY_FORM.homepageHotelBookedSnapshot,
          fields: { ...formFields, ...termsAcceptanceFormFields() }
        }
      })
      if (!result.ok) {
        setSubmitting(false)
        if (result.code === ENQUIRY_CONFLICT_EXISTING_PHONE) {
          setError(
            `${result.message} Sign in at golfsolirl.com/portal with the email you used before, then continue your trip.`
          )
        } else {
          setError(result.message ?? 'Could not send your arrival snapshot right now.')
        }
        return
      }
    } catch {
      setSubmitting(false)
      setError('Could not send your details right now. Try again or call us directly.')
      return
    }
    window.location.assign('/continue-trip')
  }

  return (
    <div id="already-booked-hotel" className="mt-10 w-full scroll-mt-28 lg:mt-12">
      <AnimatePresence mode="wait" initial={false}>
        {!open ? (
          <m.div
            key="already-booked-cta"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.28, ease: 'easeOut' }}
            className="mx-auto flex w-full max-w-xl flex-col items-center gap-3 lg:max-w-2xl"
          >
            <p className="max-w-[42rem] text-center font-ge text-sm font-semibold leading-relaxed text-ge-gray500 sm:text-[0.95rem]">
              {alreadyBookedHotelCopy.toggleSub}
            </p>
            <button
              type="button"
              aria-expanded={false}
              aria-controls="already-booked-flight-panel"
              onClick={() => setOpen(true)}
              className="group flex w-full max-w-md items-center justify-center gap-3 rounded-full border border-gs-dark/12 bg-gs-dark px-5 py-3.5 font-ge text-sm font-extrabold uppercase tracking-[0.12em] text-white shadow-[0_18px_40px_rgba(6,59,42,0.18)] transition-all hover:border-gs-green hover:bg-gs-green hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 focus-visible:ring-offset-[#eef2ef] sm:px-8 sm:py-4 sm:text-[0.8rem]"
            >
              <Hotel className="h-5 w-5 shrink-0 text-[#fbe8b5] transition-transform group-hover:scale-110" aria-hidden />
              <span className="text-balance">{alreadyBookedHotelCopy.toggleCta}</span>
              <ChevronDown className="h-4 w-4 shrink-0 text-white/72 transition-colors group-hover:text-white" aria-hidden />
            </button>
            <p className="mt-4 text-center font-ge text-[0.72rem] font-semibold uppercase tracking-[0.14em] text-ge-gray500">
              {alreadyBookedHotelCopy.quickBookingIntro}
            </p>
            <div className="mt-2 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 font-ge text-sm font-semibold">
              <a
                href="/services/tee-time-bookings"
                className="text-gs-green underline decoration-brand-600/50 decoration-2 underline-offset-4 transition-colors hover:text-gs-dark"
              >
                {alreadyBookedHotelCopy.quickBookingTeeTimes}
              </a>
              <span className="select-none text-ge-gray300" aria-hidden>
                ·
              </span>
              <a
                href="/services/twilight-golf"
                className="text-gs-green underline decoration-brand-600/50 decoration-2 underline-offset-4 transition-colors hover:text-gs-dark"
              >
                {alreadyBookedHotelCopy.quickBookingTwilight}
              </a>
            </div>
          </m.div>
        ) : (
          <m.div
            key="already-booked-panel"
            id="already-booked-flight-panel"
            role="region"
            aria-labelledby="already-booked-flight-heading"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.36, ease: 'easeOut' }}
            className="relative mx-auto w-full"
          >
            <div
              aria-hidden
              className="pointer-events-none absolute -left-6 top-1/2 hidden h-[118%] w-24 -translate-y-1/2 rotate-[-8deg] rounded-full bg-gradient-to-b from-brand-800/25 via-transparent to-brand-700/20 blur-2xl md:block"
            />
            <div className="relative overflow-hidden rounded-[1.75rem] border border-[#d9cfbb] bg-[#fffaf1] p-6 pt-14 shadow-[0_24px_60px_rgba(40,33,19,0.16)] ring-1 ring-white/75 sm:p-8 sm:pt-14 lg:p-10 lg:pt-16">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="absolute right-3 top-3 z-20 inline-flex h-10 w-10 items-center justify-center rounded-full border border-gs-dark/12 bg-white text-gs-dark transition-colors hover:border-gs-green hover:bg-gs-dark hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-700 focus-visible:ring-offset-2 focus-visible:ring-offset-[#fffaf1] sm:right-4 sm:top-4"
              >
                <span className="sr-only">{alreadyBookedHotelCopy.closeForm}</span>
                <X className="h-5 w-5" aria-hidden />
              </button>
              <div
                aria-hidden
                className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full border border-brand-700/30"
              />
              <div
                aria-hidden
                className="pointer-events-none absolute -bottom-10 left-1/2 h-32 w-[120%] -translate-x-1/2 bg-gradient-to-t from-[#eadfca]/90 to-transparent"
              />

              <div className="relative grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10 xl:gap-14">
                <div className="min-w-0 lg:col-span-5 xl:col-span-4">
            <div className="inline-flex items-center gap-2 rounded-full border border-gs-green/16 bg-white px-3 py-1.5 font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.22em] text-gs-green shadow-[0_12px_24px_rgba(6,59,42,0.08)]">
              <Hotel className="h-3.5 w-3.5 text-brand-700" aria-hidden />
              {alreadyBookedHotelCopy.badge}
            </div>
            <h3
              id="already-booked-flight-heading"
              className="mt-4 font-ge text-xl font-extrabold leading-tight text-gs-dark sm:text-2xl lg:text-[1.65rem] lg:leading-snug"
            >
              {alreadyBookedHotelCopy.title}
            </h3>
            <p className="mt-3 max-w-prose font-ge text-sm leading-relaxed text-gs-dark/78 sm:text-[0.95rem]">
              {alreadyBookedHotelCopy.subtitle}
            </p>
            <p className="mt-5 flex items-start gap-2 font-ge text-xs font-semibold uppercase leading-relaxed tracking-[0.18em] text-gs-dark/68">
              <Sparkles className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-700" aria-hidden />
              {alreadyBookedHotelCopy.footnote}
            </p>
                </div>

                <form
                  onSubmit={handleSubmit}
                  className="relative min-w-0 space-y-5 rounded-2xl border border-[#d9d9d9] bg-white/96 p-5 shadow-[inset_0_1px_0_rgba(255,255,255,0.8),0_18px_40px_rgba(6,32,22,0.08)] sm:p-6 lg:col-span-7 lg:p-8 xl:col-span-8"
                  noValidate
                >
                  <div className="flex items-center gap-2 border-b border-ge-gray100 pb-3 font-ge text-xs font-bold uppercase tracking-[0.2em] text-gs-dark/72">
                    <PlaneLanding className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                    Arrival snapshot
                  </div>

                  <div className="grid grid-cols-1 gap-4 lg:grid-cols-6 lg:gap-x-5">
                    <div className="min-w-0 lg:col-span-6">
                      <CaptainNameFields
                        firstName={firstName}
                        surname={surname}
                        onFirstNameChange={setFirstName}
                        onSurnameChange={setSurname}
                        labelClass="mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72"
                        inputClass="h-11 w-full rounded-xl border border-white/20 bg-white px-3.5 font-ge text-sm text-gs-dark shadow-sm outline-none ring-brand-700/40 transition-shadow placeholder:text-ge-gray300 focus:border-brand-700 focus:ring-2"
                        idPrefix={NAME_ID_PREFIX}
                        required
                        withHint={false}
                      />
                    </div>
                    <label className="block min-w-0 lg:col-span-6">
                      <span className="mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72">
                        Email
                      </span>
                      <input
                        name="email"
                        type="email"
                        autoComplete="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="h-11 w-full rounded-xl border border-white/20 bg-white px-3.5 font-ge text-sm text-gs-dark shadow-sm outline-none ring-brand-700/40 transition-shadow placeholder:text-ge-gray300 focus:border-brand-700 focus:ring-2"
                        placeholder="you@example.com"
                      />
                    </label>
                    <label className="block min-w-0 lg:col-span-6">
                      <span className="mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72">
                        {alreadyBookedHotelCopy.mobileLabel}
                      </span>
                      <input
                        name="mobile"
                        type="tel"
                        autoComplete="tel"
                        inputMode="tel"
                        value={mobile}
                        onChange={(e) => setMobile(e.target.value)}
                        className="h-11 w-full rounded-xl border border-white/20 bg-white px-3.5 font-ge text-sm text-gs-dark shadow-sm outline-none ring-brand-700/40 transition-shadow placeholder:text-ge-gray300 focus:border-brand-700 focus:ring-2"
                        placeholder="+353 87 000 0000"
                      />
                      <span className="mt-1.5 block max-w-xl font-ge text-[0.68rem] leading-snug text-gs-dark/68">
                        {alreadyBookedHotelCopy.mobileHint}
                      </span>
                    </label>

                    <div className="space-y-3 lg:col-span-6">
                      <p className="font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72">
                        {alreadyBookedHotelCopy.travelModePrompt}
                      </p>
                      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                        <button
                          type="button"
                          onClick={() => setMode('flight')}
                          className={cx(
                            'flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] transition-all',
                            travelMode === 'flight'
                              ? 'border-gs-green bg-gs-dark text-white shadow-[0_0_0_1px_rgba(6,59,42,0.16)]'
                              : 'border-[#d9d9d9] bg-[#faf5ea] text-gs-dark hover:border-gs-green/45 hover:bg-white'
                          )}
                        >
                          <PlaneLanding
                            className={cx(
                              'h-4 w-4 shrink-0',
                              travelMode === 'flight' ? 'text-[#fbe8b5]' : 'text-brand-700'
                            )}
                            aria-hidden
                          />
                          {alreadyBookedHotelCopy.modeFlight}
                        </button>
                        <button
                          type="button"
                          onClick={() => setMode('arrived')}
                          className={cx(
                            'flex min-h-[48px] items-center justify-center gap-2 rounded-xl border-2 px-4 py-3 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] transition-all',
                            travelMode === 'arrived'
                              ? 'border-gs-green bg-gs-dark text-white shadow-[0_0_0_1px_rgba(6,59,42,0.16)]'
                              : 'border-[#d9d9d9] bg-[#faf5ea] text-gs-dark hover:border-gs-green/45 hover:bg-white'
                          )}
                        >
                          <MapPin
                            className={cx(
                              'h-4 w-4 shrink-0',
                              travelMode === 'arrived' ? 'text-[#fbe8b5]' : 'text-brand-700'
                            )}
                            aria-hidden
                          />
                          {alreadyBookedHotelCopy.modeArrived}
                        </button>
                      </div>
                    </div>
                  </div>

                  <AnimatePresence initial={false} mode="wait">
                    {travelMode === 'flight' ? (
                      <m.div
                        key="mode-flight"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="grid grid-cols-1 gap-4 sm:grid-cols-2 sm:gap-x-4 lg:grid-cols-6 lg:gap-x-5"
                      >
                        <label className="block min-w-0 sm:col-span-1 lg:col-span-3">
                          <span className="mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72">
                            {alreadyBookedHotelCopy.flightLabel}
                          </span>
                          <input
                            ref={flightFieldRef}
                            name="flightNo"
                            autoComplete="off"
                            value={flightNo}
                            onChange={(e) => setFlightNo(e.target.value)}
                            className="h-11 w-full rounded-xl border border-white/20 bg-white px-3.5 font-ge text-sm text-gs-dark shadow-sm outline-none ring-brand-700/40 transition-shadow placeholder:text-ge-gray300 focus:border-brand-700 focus:ring-2"
                            placeholder={alreadyBookedHotelCopy.flightPlaceholder}
                          />
                        </label>
                        <div className="block min-w-0 sm:col-span-1 lg:col-span-3">
                          <span className="mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72">
                            {alreadyBookedHotelCopy.arrivalLabel}
                          </span>
                          <TimeOfDayField
                            name="arrivalTime"
                            value={arrivalTime}
                            onChange={setArrivalTime}
                            required
                            selectClassName="h-11 w-full min-w-0 rounded-xl border border-white/20 bg-white px-3.5 font-ge text-sm text-gs-dark shadow-sm outline-none ring-brand-700/40 transition-shadow focus:border-brand-700 focus:ring-2"
                            hourAriaLabel="Landing hour"
                            minuteAriaLabel="Landing minute"
                          />
                        </div>
                      </m.div>
                    ) : null}
                    {travelMode === 'arrived' ? (
                      <m.div
                        key="mode-arrived"
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        transition={{ duration: 0.22, ease: 'easeOut' }}
                        className="space-y-2"
                      >
                        <div className="block min-w-0 max-w-md">
                          <span className="mb-1.5 block font-ge text-[0.72rem] font-bold uppercase tracking-[0.14em] text-gs-dark/72">
                            {alreadyBookedHotelCopy.collectionTimeLabel}
                          </span>
                          <TimeOfDayField
                            name="collectionTime"
                            value={collectionTime}
                            onChange={setCollectionTime}
                            required
                            hourRef={collectionFieldRef}
                            selectClassName="h-11 w-full min-w-0 rounded-xl border border-white/20 bg-white px-3.5 font-ge text-sm text-gs-dark shadow-sm outline-none ring-brand-700/40 transition-shadow focus:border-brand-700 focus:ring-2"
                            hourAriaLabel="Collection hour"
                            minuteAriaLabel="Collection minute"
                          />
                          <span className="mt-1.5 block font-ge text-[0.68rem] leading-snug text-gs-dark/68">
                            {alreadyBookedHotelCopy.collectionTimeHint}
                          </span>
                        </div>
                      </m.div>
                    ) : null}
                  </AnimatePresence>

                  {error ? (
                    <p
                      className="rounded-lg border border-red-300/80 bg-red-50 px-3 py-2 font-ge text-sm text-red-900"
                      role="alert"
                    >
                      {error}
                    </p>
                  ) : null}

                  <GeTermsAcceptanceField
                    checked={termsAccepted}
                    onChange={setTermsAccepted}
                    id="terms-already-booked"
                  />

                  <button
                    type="submit"
                    disabled={submitting || !termsAccepted}
                    className="group relative w-full overflow-hidden rounded-full bg-gradient-to-r from-brand-800 via-[#136047] to-brand-600 py-3.5 font-ge text-sm font-extrabold uppercase tracking-[0.16em] text-white shadow-[0_10px_28px_rgba(19, 96, 71,0.35)] transition-transform duration-300 hover:scale-[1.02] active:scale-[0.99]"
                  >
                    <span className="relative z-[1]">{submitting ? 'Sending...' : alreadyBookedHotelCopy.submit}</span>
                    <span
                      aria-hidden
                      className="pointer-events-none absolute inset-0 translate-x-[-100%] bg-white/25 transition-transform duration-500 group-hover:translate-x-0"
                    />
                  </button>
                </form>
              </div>
            </div>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  )
}

export { STORAGE_KEY as GOLF_SOL_TRIP_FLIGHT_PREFILL_KEY }
