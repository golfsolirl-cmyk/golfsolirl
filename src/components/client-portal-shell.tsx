import { AnimatePresence, m } from 'framer-motion'
import { useState, type ReactNode } from 'react'
import {
  ClientMobileMenuDrawer,
  ClientSidebar,
  CLIENT_SIDEBAR_ITEMS,
  clientNavIdForSection,
  type ClientPortalSectionId
} from './client-sidebar'
import { ClientPortalAppHeader } from './client-portal-app-header'
import { PortalBottomNav } from './portal-bottom-nav'
import { CLIENT_MOBILE_TAB_ITEMS } from '../lib/portal-mobile-nav'

export type { ClientPortalSectionId }

type ClientPortalShellProps = {
  readonly activeSection: ClientPortalSectionId
  readonly onSectionChange: (id: ClientPortalSectionId) => void
  readonly unreadMessages?: boolean
  readonly clientFirstName?: string
  readonly clientBookingRef?: string | null
  readonly clientTripDatesLine?: string | null
  readonly onSignOut?: () => void | Promise<void>
  readonly showAdminLink?: boolean
  readonly children: ReactNode
}

/**
 * Client desk shell — app header + sidebar (desktop) + bottom tabs (mobile).
 * No public-site chrome; content never sits under the header or tab bar.
 */
export function ClientPortalShell({
  activeSection,
  onSectionChange,
  unreadMessages = false,
  clientFirstName = '',
  clientBookingRef = null,
  clientTripDatesLine = null,
  onSignOut,
  showAdminLink = false,
  children
}: ClientPortalShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const navId = clientNavIdForSection(activeSection)
  const activeItem = CLIENT_SIDEBAR_ITEMS.find((i) => i.id === navId)
  const activeLabel = activeItem?.label ?? 'Home'

  const mobileTabs = CLIENT_MOBILE_TAB_ITEMS.map((item) =>
    item.id === 'messages' && unreadMessages ? { ...item, badge: true } : item
  )

  return (
    <div className="portal-ui-root client-portal-app min-h-screen max-w-full min-w-0 overflow-x-hidden bg-[#f7f8f6] pb-[calc(var(--client-bottom-nav-h)+env(safe-area-inset-bottom,0px))] pt-[calc(var(--client-app-header-h)+env(safe-area-inset-top,0px))] lg:pb-8">
      <ClientPortalAppHeader
        bookingRef={clientBookingRef}
        firstName={clientFirstName}
        menuOpen={mobileNavOpen}
        onMenuToggle={() => setMobileNavOpen((o) => !o)}
        onOpenMessages={() => onSectionChange('messages')}
        sectionLabel={activeLabel}
        tripDatesLine={clientTripDatesLine}
        unreadMessages={unreadMessages}
      />

      <ClientMobileMenuDrawer
        activeSection={activeSection}
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
        onSectionChange={onSectionChange}
        onSignOut={onSignOut}
        showAdminLink={showAdminLink}
        unreadMessages={unreadMessages}
      />

      <div className="mx-auto flex w-full max-w-[1680px] gap-6 px-4 pt-3 sm:px-6 lg:gap-8 lg:px-8 lg:pt-4">
        <ClientSidebar
          activeSection={activeSection}
          mobileOpen={mobileNavOpen}
          onMobileClose={() => setMobileNavOpen(false)}
          onSectionChange={onSectionChange}
          onSignOut={onSignOut}
          showAdminLink={showAdminLink}
          unreadMessages={unreadMessages}
        />

        <div className="min-w-0 flex-1">
          {/* Home uses the app bar as its title; other tabs get one screen title. */}
          {navId !== 'home' ? (
            <div className="mb-4 lg:mb-5">
              <h1 className="font-display text-2xl font-semibold tracking-tight text-forest-950 sm:text-3xl">
                {activeLabel}
              </h1>
            </div>
          ) : null}

          <div className="min-w-0" id="client-trip-desk-active-section">
            <AnimatePresence mode="wait">
              <m.div
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                initial={{ opacity: 0, y: 8 }}
                key={navId}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                {children}
              </m.div>
            </AnimatePresence>
          </div>
        </div>
      </div>

      <PortalBottomNav
        activeId={navId}
        ariaLabel="Client portal primary navigation"
        items={mobileTabs}
        onChange={onSectionChange}
      />
    </div>
  )
}

export function ClientPortalSection({
  section,
  activeSection,
  children,
  showWhen
}: {
  readonly section: ClientPortalSectionId
  readonly activeSection: ClientPortalSectionId
  readonly children: ReactNode
  /** Folded nav: also show this block when another section id is active. */
  readonly showWhen?: readonly ClientPortalSectionId[]
}) {
  const visibleIds = showWhen ?? [section]
  if (!visibleIds.includes(activeSection)) {
    return null
  }
  return <div className="space-y-6 lg:space-y-8">{children}</div>
}
