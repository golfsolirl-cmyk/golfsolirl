import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { GeNavbar, type GeNavbarPortalSlot } from '../pages/golf-experience/sections/ge-navbar'
import { GeHero } from '../pages/golf-experience/sections/hero'
import { GeFooter } from '../pages/golf-experience/sections/ge-footer'
import { GeBrandLockup } from '../pages/golf-experience/components/brand-lockup'
import { useAuth } from '../providers/auth-provider'

export type DashboardVariant = 'client' | 'admin' | 'driver'

interface DashboardLayoutProps {
  readonly title: string
  readonly subtitle?: string
  readonly kicker: string
  readonly variant: DashboardVariant
  /** Optional badge / icon row shown beside the hero title (e.g. client notifications). */
  readonly titleAdornment?: ReactNode
  /**
   * @deprecated Prefer composing booking ref / trip dates into `subtitle`.
   * Kept so existing call sites keep compiling while the slim header is retired.
   */
  readonly clientFirstName?: string
  /** @deprecated Prefer `subtitle` — booking / account reference. */
  readonly clientBookingRef?: string | null
  /** @deprecated Prefer `subtitle` — trip dates already formatted DD/MM/YYYY. */
  readonly clientTripDatesLine?: string | null
  readonly children: ReactNode
}

/** Client-area hero clock — readable US-style date + 12h time (Ireland timezone). */
const dublinTimestamp = () => {
  const now = new Date()
  const dateLine = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Dublin',
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  }).format(now)
  const timeLine = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Europe/Dublin',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true
  }).format(now)
  return `${dateLine} at ${timeLine}`
}

/** Build a calm hero subtitle from optional booking meta when callers still pass legacy props. */
const clientHeroSubtitle = (
  subtitle: string | undefined,
  bookingRef: string | null | undefined,
  tripDatesLine: string | null | undefined
): string | undefined => {
  if (subtitle?.trim()) return subtitle.trim()
  const ref = bookingRef?.trim() ?? ''
  const dates = tripDatesLine?.trim() ?? ''
  const parts = [ref ? `Ref ${ref}` : null, dates || null].filter(Boolean) as string[]
  return parts.length > 0 ? parts.join(' · ') : undefined
}

export function DashboardLayout({
  title,
  subtitle,
  kicker,
  variant,
  titleAdornment,
  clientBookingRef,
  clientTripDatesLine,
  children
}: DashboardLayoutProps) {
  const { signOut, profile } = useAuth()
  const [clock, setClock] = useState(dublinTimestamp)

  useEffect(() => {
    const id = window.setInterval(() => setClock(dublinTimestamp()), 60_000)
    return () => window.clearInterval(id)
  }, [])

  const handleSignOut = useCallback(async () => {
    await signOut()
  }, [signOut])

  const portalSlot: GeNavbarPortalSlot = useMemo(
    () => ({
      variant: variant === 'driver' ? 'driver' : variant,
      showAdminDashboardLink: variant === 'client' && profile?.role === 'admin',
      onSignOut: handleSignOut
    }),
    [variant, profile?.role, handleSignOut]
  )

  const isClient = variant === 'client'
  const resolvedSubtitle = isClient
    ? clientHeroSubtitle(subtitle, clientBookingRef, clientTripDatesLine) ?? subtitle
    : subtitle

  return (
    <div
      className="ge-page flex min-h-screen flex-col overflow-x-hidden bg-white font-ge text-gs-dark"
      data-dashboard-variant={variant}
    >
      <GeNavbar portalSlot={portalSlot} />

      <main id="main" className="flex flex-1 flex-col">
        <GeHero
          variant="portal"
          portalBackdrop={variant === 'driver' ? 'classic' : variant === 'admin' ? 'admin' : 'client'}
          portalKicker={kicker}
          portalTitle={title}
          portalTimestamp={clock}
          portalSubtitle={resolvedSubtitle}
          portalAdornment={titleAdornment}
        />

        <div
          className={
            variant === 'admin' || isClient
              ? 'relative z-[1] mx-auto w-full max-w-[1680px] flex-1 px-5 pb-16 pt-5 text-base leading-relaxed sm:px-8 lg:px-10 lg:pt-6 xl:px-12'
              : 'relative z-[1] mx-auto w-full max-w-[1180px] flex-1 px-5 pb-16 pt-5 text-[1.125rem] leading-[1.72] sm:px-8 sm:text-[1.1875rem] sm:leading-[1.75] md:pb-24 md:pt-6'
          }
        >
          {children}
        </div>
      </main>

      <GeFooter />
    </div>
  )
}

export function DashboardLoadingShell({ label }: { readonly label: string }) {
  return (
    <div className="ge-page flex min-h-screen flex-col overflow-x-hidden bg-white text-gs-dark">
      <GeNavbar />
      <main
        id="main"
        className="ge-pad-under-fixed-header flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center"
      >
        <div className="mb-8 scale-[0.92] opacity-95">
          <GeBrandLockup tone="on-light" mode="footer" />
        </div>
        <p className="font-ge text-base font-bold uppercase tracking-[0.14em] text-ge-gray500">{label}</p>
      </main>
      <GeFooter />
    </div>
  )
}
