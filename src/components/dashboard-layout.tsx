import type { ReactNode } from 'react'
import { useCallback, useEffect, useState } from 'react'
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
  /** Optional badge / icon row shown beside the admin hero title. */
  readonly titleAdornment?: ReactNode
  /** Kept for call-site compatibility — client identity renders in ClientPortalShell. */
  readonly clientFirstName?: string
  readonly clientBookingRef?: string | null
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
  children
}: DashboardLayoutProps) {
  const { signOut } = useAuth()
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

  /* Client desk is app chrome — no public navbar/footer. Identity lives in ClientPortalShell. */
  if (isClient) {
    return (
      <div
        className="ge-page flex min-h-screen flex-col overflow-x-hidden bg-[#f7f8f6] font-ge text-gs-dark [scroll-padding-top:calc(var(--client-app-header-h)+env(safe-area-inset-top,0px)+0.75rem)] [scroll-padding-bottom:calc(var(--client-bottom-nav-h)+env(safe-area-inset-bottom,0px))]"
        data-dashboard-variant="client"
      >
        <main className="flex flex-1 flex-col" id="main">
          {children}
        </main>
      </div>
    )
  }

  const portalSlot: GeNavbarPortalSlot = {
    variant: variant === 'driver' ? 'driver' : 'admin',
    showAdminDashboardLink: false,
    onSignOut: handleSignOut
  }

  return (
    <div
      className="ge-page flex min-h-screen flex-col overflow-x-hidden bg-white font-ge text-gs-dark [scroll-padding-top:calc(var(--ge-fixed-header-h)+0.75rem)]"
      data-dashboard-variant={variant}
    >
      <GeNavbar portalSlot={portalSlot} />

      <main className="flex flex-1 flex-col" id="main">
        <GeHero
          portalAdornment={titleAdornment}
          portalBackdrop={variant === 'driver' ? 'classic' : 'admin'}
          portalKicker={kicker}
          portalSubtitle={subtitle}
          portalTimestamp={clock}
          portalTitle={title}
          variant="portal"
        />

        <div
          className={
            variant === 'admin'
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
        className="ge-pad-under-fixed-header flex flex-1 flex-col items-center justify-center px-6 pb-24 text-center"
        id="main"
      >
        <div className="mb-8 scale-[0.92] opacity-95">
          <GeBrandLockup mode="footer" tone="on-light" />
        </div>
        <p className="font-ge text-base font-bold uppercase tracking-[0.14em] text-ge-gray500">{label}</p>
      </main>
      <GeFooter />
    </div>
  )
}
