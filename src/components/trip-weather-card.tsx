import { useEffect, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { usePreferredFirstName } from '../hooks/use-preferred-first-name'
import { weatherCardTitle } from '../lib/preferred-first-name-copy'
import {
  fetchTripWeather,
  formatTripWeatherDayLabel,
  resolveTripStayWindow,
  weatherCodeGlyph,
  weatherCodeLabel,
  type TripWeatherPayload
} from '../lib/trip-weather'

type TripWeatherCardProps = {
  /** ISO yyyy-mm-dd arrival / tee-week start. */
  start?: string | null
  /** ISO yyyy-mm-dd departure / homeward date. */
  end?: string | null
  /** When end is omitted, nights (hotel nights) derive the end date. */
  nights?: number | null
  /** Optional base / hotel / area text for Costa del Sol coords. */
  area?: string | null
  className?: string
}

/**
 * Compact pre-submit weather strip. Renders nothing until valid dates resolve
 * and Open-Meteo data loads; hides quietly on failure.
 */
export function TripWeatherCard({ start, end, nights, area, className = '' }: TripWeatherCardProps) {
  const { firstName: preferredFirstName } = usePreferredFirstName()
  const [payload, setPayload] = useState<TripWeatherPayload | null>(null)
  const [ready, setReady] = useState(false)

  const stay = resolveTripStayWindow({ start, end, nights })

  useEffect(() => {
    if (!stay) {
      setPayload(null)
      setReady(false)
      return
    }

    const controller = new AbortController()
    let cancelled = false
    setReady(false)
    setPayload(null)

    const timer = globalThis.setTimeout(() => {
      void (async () => {
        const data = await fetchTripWeather({
          start: stay.start,
          end: stay.end,
          area,
          signal: controller.signal
        })
        if (cancelled) return
        setPayload(data)
        setReady(Boolean(data))
      })()
    }, 280)

    return () => {
      cancelled = true
      controller.abort()
      globalThis.clearTimeout(timer)
    }
  }, [stay?.start, stay?.end, area])

  if (!stay || !ready || !payload) return null

  const isTypical = payload.mode === 'typical'
  const title = weatherCardTitle(
    preferredFirstName,
    isTypical ? 'typical' : 'forecast',
    payload.locationLabel
  )

  return (
    <AnimatePresence>
      <motion.aside
        key={`${payload.mode}-${payload.start}-${payload.end}-${payload.locationLabel}`}
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        exit={{ opacity: 0, y: 6 }}
        transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
        className={`rounded-2xl border border-gs-green/15 bg-gradient-to-br from-[#f7f4ec] via-white to-[#eef5f1] px-3.5 py-3 shadow-[0_8px_24px_rgba(8,46,35,0.06)] ${className}`}
        aria-live="polite"
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1">
          <p className="font-ge text-[0.82rem] font-bold leading-snug text-gs-dark sm:text-[0.88rem]">
            {title}
          </p>
          {isTypical ? (
            <span className="rounded-full bg-gs-dark/5 px-2 py-0.5 font-ge text-[0.65rem] font-extrabold uppercase tracking-[0.1em] text-gs-dark/70">
              Typical for these dates
            </span>
          ) : (
            <span className="font-ge text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-gs-green/80">
              Live forecast
            </span>
          )}
        </div>

        <ul className="mt-2.5 flex gap-2 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {payload.days.map((day, i) => (
            <motion.li
              key={day.date}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.04 * i, duration: 0.22 }}
              className="min-w-[4.75rem] flex-1 rounded-xl border border-white/80 bg-white/70 px-2 py-2 text-center shadow-sm"
            >
              <p className="font-ge text-[0.62rem] font-extrabold uppercase tracking-[0.08em] text-ge-gray500">
                {formatTripWeatherDayLabel(day.date)}
              </p>
              <p className="mt-1 text-lg leading-none text-gs-dark" aria-hidden>
                {weatherCodeGlyph(day.weatherCode)}
              </p>
              <p className="sr-only">{weatherCodeLabel(day.weatherCode)}</p>
              <p className="mt-1 font-ge text-[0.78rem] font-bold tabular-nums text-gs-dark">
                {Math.round(day.tempMaxC)}°
                <span className="font-semibold text-ge-gray500"> / {Math.round(day.tempMinC)}°</span>
              </p>
              <p className="mt-0.5 font-ge text-[0.62rem] font-medium text-ge-gray500">
                Rain {Math.round(day.rainChancePct)}%
              </p>
              <p className="font-ge text-[0.62rem] font-medium text-ge-gray500">
                Wind {Math.round(day.windKmh)} km/h
              </p>
            </motion.li>
          ))}
        </ul>

        {isTypical ? (
          <p className="mt-2 font-ge text-[0.68rem] leading-relaxed text-ge-gray500">
            Averages from recent years for the same calendar dates — not a live forecast.
          </p>
        ) : null}
      </motion.aside>
    </AnimatePresence>
  )
}
