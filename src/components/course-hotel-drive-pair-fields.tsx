import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type ReactNode
} from 'react'
import { ChevronDown, Map as MapIcon } from 'lucide-react'
import { COURSES, type CoastalCourse } from '../data/coastal-golf-data'
import {
  matchCoursesForHotelByDrive,
  matchHotelsForCoursesByDrive,
  resolveCoursesByNames,
  resolveMapHotelByName,
  type MatchedCourseByDrive,
  type MatchedHotelByDrive
} from '../lib/map-drive-pairing'

function aboutDriveLabel(minutes: number, beyond = false): string {
  const base = `about ${minutes} min`
  return beyond ? `${base} · a bit further` : base
}
import { getUniqueMapHotels, type MapHotelPin } from '../lib/unique-map-hotels'
import { cx } from '../lib/utils'

const CourseHotelDriveMiniMap = lazy(async () => {
  const mod = await import('./course-hotel-drive-mini-map')
  return { default: mod.CourseHotelDriveMiniMap }
})

const OTHER_HOTEL_VALUE = '__other_area__'

export type CourseHotelDrivePairFieldsProps = {
  readonly courseNames: readonly string[]
  readonly hotelValue: string
  readonly onCoursesChange: (names: string[]) => void
  readonly onHotelChange: (value: string) => void
  readonly showCourses?: boolean
  readonly showHotel?: boolean
  /** Airport transfer selected on the form. */
  readonly showAirportTransfer?: boolean
  /** Course/day transfer legs (typically golf + transfers). */
  readonly showCourseTransfers?: boolean
  readonly labelClass?: string
  readonly inputClass?: string
  readonly idPrefix?: string
}

function useIsMobileCollapsedDefault() {
  const [collapsed, setCollapsed] = useState(true)
  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setCollapsed(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  return [collapsed, setCollapsed] as const
}

function SearchSelect({
  id,
  label,
  labelClass,
  inputClass,
  valueLabel,
  placeholder,
  options,
  onPick,
  emptyHint
}: {
  readonly id: string
  readonly label: string
  readonly labelClass: string
  readonly inputClass: string
  readonly valueLabel: string
  readonly placeholder: string
  readonly options: readonly { readonly key: string; readonly primary: string; readonly secondary?: string }[]
  readonly onPick: (key: string) => void
  readonly emptyHint?: string
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const [hi, setHi] = useState(0)
  const blurTimer = useRef<number | null>(null)

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return options.slice(0, 12)
    return options
      .filter(
        (o) =>
          o.primary.toLowerCase().includes(q) ||
          (o.secondary?.toLowerCase().includes(q) ?? false)
      )
      .slice(0, 12)
  }, [options, query])

  useEffect(() => {
    if (!open) setHi(0)
  }, [query, open])

  const cancelBlur = () => {
    if (blurTimer.current != null) {
      window.clearTimeout(blurTimer.current)
      blurTimer.current = null
    }
  }

  const pick = (key: string) => {
    onPick(key)
    setQuery('')
    setOpen(false)
  }

  return (
    <div className="relative">
      <label className="block" htmlFor={id}>
        <span className={labelClass}>{label}</span>
        <input
          id={id}
          className={inputClass}
          autoComplete="off"
          placeholder={valueLabel || placeholder}
          value={open ? query : valueLabel}
          onChange={(e) => {
            setQuery(e.target.value)
            setOpen(true)
          }}
          onFocus={() => {
            cancelBlur()
            setQuery('')
            setOpen(true)
          }}
          onBlur={() => {
            blurTimer.current = window.setTimeout(() => setOpen(false), 160)
          }}
          onKeyDown={(e) => {
            if (!open || filtered.length === 0) return
            if (e.key === 'ArrowDown') {
              e.preventDefault()
              setHi((h) => Math.min(filtered.length - 1, h + 1))
            } else if (e.key === 'ArrowUp') {
              e.preventDefault()
              setHi((h) => Math.max(0, h - 1))
            } else if (e.key === 'Enter') {
              e.preventDefault()
              pick(filtered[hi].key)
            } else if (e.key === 'Escape') {
              setOpen(false)
            }
          }}
        />
      </label>
      {open ? (
        <ul
          className="absolute left-0 right-0 top-full z-40 mt-1 max-h-56 overflow-auto rounded-xl border border-slate-200 bg-white py-1 shadow-lg ring-1 ring-black/5"
          role="listbox"
        >
          {filtered.length === 0 ? (
            <li className="px-3 py-2.5 font-ge text-sm text-slate-500">{emptyHint ?? 'No matches'}</li>
          ) : (
            filtered.map((opt, i) => (
              <li key={opt.key} role="option" aria-selected={i === hi}>
                <button
                  type="button"
                  className={cx(
                    'flex w-full items-baseline justify-between gap-3 px-3 py-2.5 text-left font-ge text-sm transition-colors',
                    i === hi ? 'bg-emerald-50' : 'hover:bg-slate-50'
                  )}
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => pick(opt.key)}
                >
                  <span className="min-w-0 truncate font-semibold text-gs-dark">{opt.primary}</span>
                  {opt.secondary ? (
                    <span className="shrink-0 text-xs font-bold text-gs-green">{opt.secondary}</span>
                  ) : null}
                </button>
              </li>
            ))
          )}
        </ul>
      ) : null}
    </div>
  )
}

function Note({ children }: { readonly children: ReactNode }) {
  return (
    <p
      role="status"
      className="rounded-xl bg-amber-50 px-3 py-2 font-ge text-xs font-medium text-amber-950 ring-1 ring-amber-100"
    >
      {children}
    </p>
  )
}

/**
 * Linked Courses + Hotel/area fields with ~45 min drive filtering and a
 * lazy, collapsible mini-map (AGP + transfer legs when requested).
 */
export function CourseHotelDrivePairFields({
  courseNames,
  hotelValue,
  onCoursesChange,
  onHotelChange,
  showCourses = true,
  showHotel = true,
  showAirportTransfer = false,
  showCourseTransfers = false,
  labelClass = 'mb-1.5 block font-ge text-[0.82rem] font-bold uppercase tracking-[0.12em] text-forest-800',
  inputClass = 'min-h-[52px] h-13 w-full max-w-full rounded-xl border border-ge-gray200 bg-white px-4 font-ge text-base text-gs-dark outline-none transition-shadow placeholder:text-ge-gray300 focus:border-gs-green focus:ring-2 focus:ring-gs-green/25',
  idPrefix = 'drive-pair'
}: CourseHotelDrivePairFieldsProps) {
  const reactId = useId()
  const prefix = `${idPrefix}-${reactId}`
  const hotels = useMemo(() => getUniqueMapHotels(), [])
  const [mapCollapsed, setMapCollapsed] = useIsMobileCollapsedDefault()
  const [compatNote, setCompatNote] = useState<string | null>(null)
  const [otherMode, setOtherMode] = useState(() => {
    if (!hotelValue.trim()) return false
    return !resolveMapHotelByName(hotelValue, hotels)
  })
  const [otherText, setOtherText] = useState(() =>
    hotelValue.trim() && !resolveMapHotelByName(hotelValue, hotels) ? hotelValue : ''
  )

  const selectedCourses = useMemo(
    () => resolveCoursesByNames(courseNames, COURSES),
    [courseNames]
  )

  const selectedHotel = useMemo(() => {
    if (otherMode) return null
    return resolveMapHotelByName(hotelValue, hotels)
  }, [otherMode, hotelValue, hotels])

  const hotelMatchResult = useMemo(() => {
    if (selectedCourses.length === 0) {
      return {
        usedNearestFallback: false,
        matches: hotels.map(
          (hotel): MatchedHotelByDrive => ({
            hotel,
            drive: { straightKm: 0, roadKm: 0, minutes: 0 },
            distanceKm: 0,
            scope: 'within_radius',
            nearestCourseId: ''
          })
        )
      }
    }
    return matchHotelsForCoursesByDrive(selectedCourses, hotels)
  }, [selectedCourses, hotels])

  const courseMatchResult = useMemo(() => {
    if (!selectedHotel) return null
    return matchCoursesForHotelByDrive(selectedHotel, COURSES)
  }, [selectedHotel])

  const hotelOptions = useMemo(() => {
    const rows =
      selectedCourses.length === 0
        ? hotels.map((h) => ({
            key: h.id,
            primary: h.name,
            secondary: undefined as string | undefined
          }))
        : hotelMatchResult.matches.map((m) => ({
            key: m.hotel.id,
            primary: m.hotel.name,
            secondary: aboutDriveLabel(m.drive.minutes, m.scope === 'nearest_fallback')
          }))
    return [...rows, { key: OTHER_HOTEL_VALUE, primary: 'Other / area', secondary: undefined }]
  }, [selectedCourses.length, hotels, hotelMatchResult.matches])

  const courseOptions = useMemo(() => {
    if (selectedHotel && courseMatchResult) {
      return courseMatchResult.matches.map((m: MatchedCourseByDrive) => ({
        key: m.course.id,
        primary: m.course.name,
        secondary: aboutDriveLabel(m.drive.minutes, m.scope === 'nearest_fallback')
      }))
    }
    return COURSES.map((c) => ({
      key: c.id,
      primary: c.name,
      secondary: c.region
    }))
  }, [selectedHotel, courseMatchResult])

  // Reset incompatible hotel when courses change.
  useEffect(() => {
    if (!showHotel || otherMode || !selectedHotel || selectedCourses.length === 0) return
    const ok = hotelMatchResult.matches.some((m) => m.hotel.id === selectedHotel.id)
    if (!ok) {
      onHotelChange('')
      setCompatNote('That hotel is a long drive from your course, so we cleared it. Pick one closer.')
    }
  }, [
    selectedCourses,
    selectedHotel,
    hotelMatchResult.matches,
    otherMode,
    showHotel,
    onHotelChange
  ])

  // Reset incompatible courses when hotel changes.
  useEffect(() => {
    if (!showCourses || !selectedHotel || !courseMatchResult || courseNames.length === 0) return
    const allowed = new Set(courseMatchResult.matches.map((m) => m.course.name))
    const kept = courseNames.filter((n) => allowed.has(n))
    if (kept.length !== courseNames.length) {
      onCoursesChange(kept)
      setCompatNote(
        kept.length === 0
          ? 'Those courses are a long drive from that hotel, so we cleared them. Pick from the nearby list.'
          : 'We removed courses that are a long drive from your hotel.'
      )
    }
  }, [
    selectedHotel,
    courseMatchResult,
    courseNames,
    showCourses,
    onCoursesChange
  ])

  useEffect(() => {
    if (!compatNote) return
    const t = window.setTimeout(() => setCompatNote(null), 7000)
    return () => window.clearTimeout(t)
  }, [compatNote])

  const pickCourse = useCallback(
    (courseId: string) => {
      const course = COURSES.find((c) => c.id === courseId)
      if (!course) return
      const exists = courseNames.includes(course.name)
      if (exists) {
        onCoursesChange(courseNames.filter((n) => n !== course.name))
      } else {
        onCoursesChange([...courseNames, course.name])
      }
      setCompatNote(null)
    },
    [courseNames, onCoursesChange]
  )

  const pickHotelKey = useCallback(
    (key: string) => {
      if (key === OTHER_HOTEL_VALUE) {
        setOtherMode(true)
        onHotelChange(otherText.trim())
        setCompatNote(null)
        return
      }
      const hotel = hotels.find((h) => h.id === key)
      if (!hotel) return
      setOtherMode(false)
      setOtherText('')
      onHotelChange(hotel.name)
      setCompatNote(null)
    },
    [hotels, onHotelChange, otherText]
  )

  const hotelValueLabel = otherMode
    ? otherText.trim()
      ? `Other / area · ${otherText.trim()}`
      : 'Other / area'
    : selectedHotel?.name ?? ''

  const courseValueLabel =
    courseNames.length === 0
      ? ''
      : courseNames.length === 1
        ? courseNames[0]
        : `${courseNames.length} courses selected`

  const mapHotels: readonly MatchedHotelByDrive[] =
    selectedCourses.length > 0
      ? hotelMatchResult.matches
      : selectedHotel
        ? [
            {
              hotel: selectedHotel,
              drive: { straightKm: 0, roadKm: 0, minutes: 0 },
              distanceKm: 0,
              scope: 'within_radius',
              nearestCourseId: ''
            }
          ]
        : []

  return (
    <div className="space-y-3">
      {showCourses ? (
        <div className="space-y-2">
          <SearchSelect
            id={`${prefix}-courses`}
            label="Courses"
            labelClass={labelClass}
            inputClass={inputClass}
            valueLabel={courseValueLabel}
            placeholder={selectedHotel ? 'Search nearby courses' : 'Search courses'}
            options={courseOptions}
            onPick={pickCourse}
            emptyHint="No nearby courses — try another hotel"
          />
          {courseNames.length > 0 ? (
            <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
              {courseNames.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    className="inline-flex min-h-9 items-center gap-1 rounded-full bg-emerald-50 px-3 py-1.5 font-ge text-xs font-bold text-gs-dark ring-1 ring-emerald-100"
                    onClick={() => onCoursesChange(courseNames.filter((n) => n !== name))}
                  >
                    {name}
                    <span aria-hidden className="text-slate-400">
                      ×
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}

      {showHotel ? (
        <div className="space-y-2">
          <SearchSelect
            id={`${prefix}-hotel`}
            label="Hotel / area"
            labelClass={labelClass}
            inputClass={inputClass}
            valueLabel={hotelValueLabel}
            placeholder={
              selectedCourses.length ? 'Search nearby hotels' : 'Search hotels or Other / area'
            }
            options={hotelOptions}
            onPick={pickHotelKey}
            emptyHint="No nearby hotels — try Other / area"
          />
          {selectedCourses.length > 0 && hotelMatchResult.usedNearestFallback ? (
            <p className="font-ge text-xs text-amber-800">
              Nothing close by — showing the nearest 3.
            </p>
          ) : null}
          {otherMode ? (
            <label className="block" htmlFor={`${prefix}-other`}>
              <span className={labelClass}>Other hotel or area</span>
              <input
                id={`${prefix}-other`}
                className={inputClass}
                placeholder="Hotel name or area"
                value={otherText}
                onChange={(e) => {
                  const v = e.target.value
                  setOtherText(v)
                  onHotelChange(v)
                }}
              />
            </label>
          ) : null}
        </div>
      ) : null}

      {compatNote ? <Note>{compatNote}</Note> : null}

      {(showCourses || showHotel) && (showAirportTransfer || selectedCourses.length > 0 || selectedHotel) ? (
        <div className="space-y-2">
          <button
            type="button"
            className="inline-flex min-h-10 items-center gap-2 font-ge text-sm font-bold text-gs-green"
            aria-expanded={!mapCollapsed}
            onClick={() => setMapCollapsed((v) => !v)}
          >
            <MapIcon className="h-4 w-4" aria-hidden />
            {mapCollapsed ? 'Show map' : 'Hide map'}
            <ChevronDown
              className={cx('h-4 w-4 transition', mapCollapsed ? '' : 'rotate-180')}
              aria-hidden
            />
          </button>
          {!mapCollapsed ? (
            <Suspense
              fallback={
                <div className="flex h-[220px] items-center justify-center rounded-2xl bg-slate-100 font-ge text-sm text-slate-500 ring-1 ring-slate-200">
                  Loading map…
                </div>
              }
            >
              <CourseHotelDriveMiniMap
                selectedCourses={selectedCourses as CoastalCourse[]}
                hotelMatches={mapHotels}
                selectedHotel={selectedHotel}
                showAirportTransfer={showAirportTransfer}
                showCourseTransfers={showCourseTransfers}
                onSelectCourse={pickCourse}
                onSelectHotel={pickHotelKey}
              />
            </Suspense>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
