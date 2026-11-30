import type { ReactNode } from 'react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import { GeNavbar, type GeNavbarPortalSlot } from '../pages/golf-experience/sections/ge-navbar'
import { GeHero } from '../pages/golf-experience/sections/hero'
import { GeFooter } from '../pages/golf-experience/sections/ge-footer'
import { GeBrandLockup } from '../pages/golf-experience/components/brand-lockup'
import { ClientPortalSlimHeader } from './client-portal-slim-header'
import { useAuth } from '../providers/auth-provider'

export type DashboardVariant = 'client' | 'admin' | 'driver'

interface DashboardLayoutProps {
  readonly title: string
  readonly subtitle?: string
  readonly kicker: string
  readonly variant: DashboardVariant
  /** Optional badge / icon row shown beside the admin hero title. */
  readonly titleAdornment?: ReactNode
  /** Client slim header — first name for “Hello, {name}”. */
  readonly clientFirstName?: string
  /** Client slim header — booking / account reference. */
  readonly clientBookingRef?: string | null
  /** Client slim header — trip dates already formatted DD/MM/YYYY. */
  readonly clientTripDatesLine?: string | null
  readonly children: ReactNode
}

/** Admin / driver portal clock — Ireland timezone. */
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

export function DashboardLayout({
  title,
  subtitle,
  kicker,
  variant,
  titleAdornment,
  clientFirstName,
  clientBookingRef,
  clientTripDatesLine,
  children
}: DashboardLayoutProps) {
  const { signOut, profile } = useAuth()
  const [clock, setClock] = useState(dublinTimestamp)
  const isClient = variant === 'client'

  useEffect(() => {
    if (isClient) return
    const id = window.setInterval(() => setClock(dublinTimestamp()), 60_000)
    return () => window.clearInterval(id)
  }, [isClient])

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

  return (
    <div
      className={
        isClient
          ? 'ge-page flex min-h-screen flex-col overflow-x-hidden bg-white font-ge text-gs-dark [scroll-padding-top:calc(var(--ge-fixed-header-h)+0.75rem)] [scroll-padding-bottom:calc(5.75rem+env(safe-area-inset-bottom,0px))]'
          : 'ge-page flex min-h-screen flex-col overflow-x-hidden bg-white font-ge text-gs-dark [scroll-padding-top:calc(var(--ge-fixed-header-h)+0.75rem)]'
      }
      data-dashboard-variant={variant}
    >
      <GeNavbar portalSlot={portalSlot} />

      <main id="main" className="flex flex-1 flex-col">
        {isClient ? (
          <div className="ge-pad-under-fixed-header">
            <ClientPortalSlimHeader
              bookingRef={clientBookingRef ?? null}
              firstName={clientFirstName ?? ''}
              tripDatesLine={clientTripDatesLine ?? null}
            />
          </div>
        ) : (
          <GeHero
            variant="portal"
            portalBackdrop={variant === 'driver' ? 'classic' : 'admin'}
            portalKicker={kicker}
            portalTitle={title}
            portalTimestamp={clock}
            portalSubtitle={subtitle}
            portalAdornment={titleAdornment}
          />
        )}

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
