import { useMemo, useState } from 'react'
import { COURSES } from '../../data/coastal-golf-data'
import { coursesSpain } from '../../pages/golf-experience/data/courses'
import { hotelsSpain } from '../../pages/golf-experience/data/hotels'
import { getHotelMedia } from '../../data/hotel-media'
import {
  dedupePlaceNames,
  placeNamesMatch,
  preferAccentedPlaceName
} from '../../lib/normalize-place-name'
import { buildTripQuoteHref } from '../../lib/trip-quote-services'
import { cx } from '../../lib/utils'
import { GeButton } from '../../pages/golf-experience/components/ge-button'

type Mode = 'courses' | 'hotels'

interface CompareRow {
  readonly label: string
  readonly values: readonly string[]
}

const ASK = 'Ask us'

function courseRichness(name: string): number {
  let score = 0
  if (COURSES.some((c) => placeNamesMatch(c.name, name))) score += 3
  if (coursesSpain.some((c) => placeNamesMatch(c.name, name))) score += 3
  const card = coursesSpain.find((c) => placeNamesMatch(c.name, name))
  if (card?.badge) score += 1
  if (card?.description) score += 1
  if (card?.image) score += 1
  return score
}

function hotelRichness(name: string): number {
  const hotel = hotelsSpain.find((h) => placeNamesMatch(h.name, name))
  if (!hotel) return 0
  let score = 2
  if (hotel.badge) score += 1
  if (hotel.tagline) score += 1
  if (hotel.nearestCourse) score += 1
  if (hotel.image) score += 1
  score += hotel.stars
  return score
}

function courseAttrs(name: string) {
  const coastal = COURSES.find((c) => placeNamesMatch(c.name, name))
  const card = coursesSpain.find((c) => placeNamesMatch(c.name, name))
  const displayName = preferAccentedPlaceName(
    coastal?.name ?? name,
    card?.name ?? name
  )
  return {
    id: coastal?.id ?? card?.name ?? displayName,
    name: displayName,
    region: coastal?.region ?? card?.area ?? ASK,
    tier: coastal?.tier ?? ASK,
    badge: card?.badge ?? ASK,
    description: card?.description ?? ASK,
    image: card?.image ?? ''
  }
}

/** Side-by-side compare for 2–3 courses or hotels using only in-repo attributes. */
export function CompareBoard() {
  const [mode, setMode] = useState<Mode>('courses')
  const courseOptions = useMemo(
    () =>
      dedupePlaceNames(
        [...COURSES.map((c) => c.name), ...coursesSpain.map((c) => c.name)],
        courseRichness
      ),
    []
  )
  const hotelOptions = useMemo(
    () => dedupePlaceNames(
      hotelsSpain.map((h) => h.name),
      hotelRichness
    ),
    []
  )

  const [selected, setSelected] = useState<string[]>([])

  const options = mode === 'courses' ? courseOptions : hotelOptions

  function toggle(name: string) {
    setSelected((prev) => {
      if (prev.includes(name)) return prev.filter((n) => n !== name)
      if (prev.length >= 3) return prev
      return [...prev, name]
    })
  }

  function switchMode(next: Mode) {
    setMode(next)
    setSelected([])
  }

  const rows: readonly CompareRow[] = useMemo(() => {
    if (selected.length < 2) return []
    if (mode === 'courses') {
      const items = selected.map((name) => courseAttrs(name))
      return [
        { label: 'Area / region', values: items.map((i) => i.region) },
        { label: 'Character', values: items.map((i) => (i.badge !== ASK ? i.badge : i.tier)) },
        { label: 'Tier (map data)', values: items.map((i) => i.tier) },
        { label: 'Notes', values: items.map((i) => i.description) }
      ]
    }
    const items = selected.map((name) => hotelsSpain.find((h) => placeNamesMatch(h.name, name)) ?? null)
    return [
      { label: 'Area', values: items.map((i) => i?.area ?? ASK) },
      { label: 'Stars', values: items.map((i) => (i ? `${i.stars}★` : ASK)) },
      { label: 'Badge', values: items.map((i) => i?.badge ?? ASK) },
      { label: 'Tagline', values: items.map((i) => i?.tagline ?? ASK) },
      { label: 'Nearest course note', values: items.map((i) => i?.nearestCourse ?? ASK) }
    ]
  }, [mode, selected])

  const quoteHref = useMemo(() => {
    if (mode === 'courses') {
      return buildTripQuoteHref({
        from: 'compare',
        courses: selected,
        golf: true,
        transfers: true,
        accommodation: true
      })
    }
    return buildTripQuoteHref({
      from: 'compare',
      hotels: selected,
      accommodation: true,
      transfers: true,
      golf: true
    })
  }, [mode, selected])

  return (
    <section className="border-t border-chrome-200/80 bg-white py-12 sm:py-14" aria-labelledby="compare-heading">
      <div className="mx-auto max-w-[1100px] px-5 sm:px-8">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
          Compare
        </p>
        <h2 id="compare-heading" className="mt-2 font-ge text-[1.45rem] font-extrabold text-gs-dark sm:text-[1.65rem]">
          Side-by-side courses or hotels
        </h2>
        <p className="mt-2 max-w-[40rem] font-ge text-base leading-7 text-ge-gray600">
          Pick two or three options. We only show attributes already in our data — anything missing says
          “Ask us”.
        </p>

        <div className="mt-6 flex flex-wrap gap-2" role="group" aria-label="Compare type">
          {(
            [
              ['courses', 'Courses'],
              ['hotels', 'Hotels']
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => switchMode(id)}
              className={cx(
                'min-h-10 rounded-full px-4 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em]',
                mode === id ? 'bg-gs-green text-white' : 'bg-cream text-gs-dark ring-1 ring-gs-dark/10'
              )}
              aria-pressed={mode === id}
            >
              {label}
            </button>
          ))}
        </div>

        <fieldset className="mt-6">
          <legend className="font-ge text-sm font-bold text-gs-dark">
            Select {mode} (2–3)
          </legend>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {options.map((name) => {
              const checked = selected.includes(name)
              const disabled = !checked && selected.length >= 3
              return (
                <li key={name}>
                  <label
                    className={cx(
                      'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 ring-1 transition',
                      checked ? 'bg-cream ring-brand-500/50' : 'bg-white ring-gs-dark/10',
                      disabled ? 'cursor-not-allowed opacity-45' : 'hover:ring-brand-500/30'
                    )}
                  >
                    <input
                      type="checkbox"
                      className="h-4 w-4 accent-gs-green"
                      checked={checked}
                      disabled={disabled}
                      onChange={() => toggle(name)}
                    />
                    <span className="font-ge text-sm font-semibold text-gs-dark">{name}</span>
                  </label>
                </li>
              )
            })}
          </ul>
        </fieldset>

        {selected.length >= 2 ? (
          <div className="mt-8 overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left font-ge">
              <caption className="sr-only">Comparison of selected {mode}</caption>
              <thead>
                <tr className="border-b border-gs-dark/10">
                  <th scope="col" className="py-3 pr-3 text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-ge-gray500">
                    Attribute
                  </th>
                  {selected.map((name) => (
                    <th key={name} scope="col" className="px-3 py-3 font-ge text-sm font-extrabold text-gs-dark">
                      {name}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {mode === 'hotels' ? (
                  <tr className="border-b border-gs-dark/6">
                    <th scope="row" className="py-4 pr-3 text-sm font-bold text-gs-dark">
                      Photo
                    </th>
                    {selected.map((name) => {
                      const hotel = hotelsSpain.find((h) => placeNamesMatch(h.name, name))
                      const media = hotel ? getHotelMedia(hotel.name) : getHotelMedia(name)
                      const src = media?.images[0] ?? hotel?.image
                      return (
                        <td key={name} className="px-3 py-4 align-top">
                          {src ? (
                            <img
                              src={src}
                              alt=""
                              loading="lazy"
                              className="aspect-[4/3] w-full max-w-[180px] rounded-xl object-cover"
                            />
                          ) : (
                            <span className="text-sm text-ge-gray500">{ASK}</span>
                          )}
                        </td>
                      )
                    })}
                  </tr>
                ) : null}
                {rows.map((row) => (
                  <tr key={row.label} className="border-b border-gs-dark/6">
                    <th scope="row" className="py-4 pr-3 text-sm font-bold text-gs-dark">
                      {row.label}
                    </th>
                    {row.values.map((value, index) => (
                      <td key={`${row.label}-${index}`} className="px-3 py-4 align-top text-sm leading-6 text-ge-gray600">
                        {value || ASK}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="mt-6">
              <GeButton href={quoteHref} variant="gs-green">
                Add selection to my trip
              </GeButton>
            </div>
          </div>
        ) : (
          <p className="mt-6 font-ge text-sm text-ge-gray600">Select at least two options to compare.</p>
        )}
      </div>
    </section>
  )
}
