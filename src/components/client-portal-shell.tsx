import { Bell, Menu } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import { ClientSidebar, CLIENT_SIDEBAR_ITEMS, type ClientPortalSectionId } from './client-sidebar'
import { IrelandPaymentsTrust } from './ireland-payments-trust'
import { PortalBottomNav } from './portal-bottom-nav'
import { CLIENT_MOBILE_TAB_ITEMS } from '../lib/portal-mobile-nav'
import { cx } from '../lib/utils'

export type { ClientPortalSectionId }

type ClientPortalShellProps = {
  readonly activeSection: ClientPortalSectionId
  readonly onSectionChange: (id: ClientPortalSectionId) => void
  readonly unreadMessages?: boolean
  readonly children: ReactNode
}

/** Layout mirrors AdminPortalShell — sidebar + sticky section chrome + bottom tabs on mobile. */
export function ClientPortalShell({
  activeSection,
  onSectionChange,
  unreadMessages = false,
  children
}: ClientPortalShellProps) {
  const [mobileNavOpen, setMobileNavOpen] = useState(false)
  const activeItem = CLIENT_SIDEBAR_ITEMS.find((i) => i.id === activeSection)
  const activeLabel = activeItem?.label ?? 'Section'

  const mobileTabs = CLIENT_MOBILE_TAB_ITEMS.map((item) =>
    item.id === 'messages' && unreadMessages ? { ...item, badge: true } : item
  )

  return (
    <div className="portal-ui-root flex min-h-[min(70vh,900px)] gap-6 pb-[calc(4.75rem+env(safe-area-inset-bottom))] lg:items-start lg:gap-8 lg:pb-4 xl:gap-10">
      <ClientSidebar
        activeSection={activeSection}
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
        onSectionChange={onSectionChange}
        unreadMessages={unreadMessages}
      />

      <div className="min-w-0 flex-1 lg:pl-1">
        <div className="sticky top-0 z-30 mb-6 flex items-center gap-4 rounded-2xl border border-forest-100 bg-white px-4 py-4 shadow-soft lg:px-6">
          <button
            aria-expanded={mobileNavOpen}
            className={cx(
              'inline-flex h-12 w-12 items-center justify-center rounded-xl border border-forest-200/90 bg-white lg:hidden',
              'text-forest-800 shadow-sm'
            )}
            onClick={() => setMobileNavOpen((o) => !o)}
            type="button"
          >
            <Menu aria-hidden className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-xl font-semibold text-forest-950 lg:text-2xl">{activeLabel}</p>
            {activeItem?.description ? (
              <p className="mt-0.5 hidden truncate text-sm text-forest-700 sm:block">{activeItem.description}</p>
            ) : null}
          </div>
          <button
            aria-label={unreadMessages ? 'New reply in Requests' : 'Open Requests'}
            className={cx(
              'relative inline-flex h-11 w-11 items-center justify-center rounded-xl border shadow-sm transition',
              unreadMessages
                ? 'border-brand-300 bg-brand-50 text-brand-800'
                : 'border-forest-200 bg-white text-forest-600'
            )}
            onClick={() => onSectionChange('messages')}
            title="Requests"
            type="button"
          >
            <Bell aria-hidden className="h-5 w-5" />
            {unreadMessages ? (
              <span className="absolute -right-1 -top-1 inline-flex h-2.5 w-2.5 rounded-full bg-brand-600 ring-2 ring-white" />
            ) : null}
          </button>
        </div>

        <div className="mb-5 flex flex-wrap gap-2" aria-label="Jump to a section">
          {(
            [
              ['home', 'Overview'],
              ['trip', 'My trip'],
              ['payments', 'Payments'],
              ['messages', 'Requests'],
              ['documents', 'Documents'],
              ['contact', 'Contact']
            ] as const
          ).map(([id, label]) => (
            <button
              className={cx(
                'min-h-10 rounded-full px-4 py-2 text-sm font-bold',
                activeSection === id
                  ? 'bg-forest-900 text-white'
                  : 'bg-white text-forest-900 ring-1 ring-forest-200 hover:bg-forest-50'
              )}
              key={id}
              onClick={() => onSectionChange(id)}
              type="button"
            >
              {label}
            </button>
          ))}
        </div>

        <div className="min-w-0" id="client-trip-desk-active-section">
          {children}
        </div>

        <div className="mt-10 border-t border-forest-100 pt-4">
          <IrelandPaymentsTrust tone="muted" />
        </div>
      </div>

      <PortalBottomNav
        activeId={
          CLIENT_MOBILE_TAB_ITEMS.some((t) => t.id === activeSection) ? activeSection : 'home'
        }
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
  children
}: {
  readonly section: ClientPortalSectionId
  readonly activeSection: ClientPortalSectionId
  readonly children: ReactNode
}) {
  if (activeSection !== section) {
    return null
  }
  return <div className="space-y-10 lg:space-y-14">{children}</div>
}
