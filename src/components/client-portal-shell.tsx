import { Bell, Menu } from 'lucide-react'
import { useState, type ReactNode } from 'react'
import {
  ClientSidebar,
  CLIENT_SIDEBAR_ITEMS,
  clientNavIdForSection,
  type ClientPortalSectionId
} from './client-sidebar'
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

/**
 * Client desk shell — five-item sidebar (desktop) + matching bottom tabs (mobile).
 */
export function ClientPortalShell({
  activeSection,
  onSectionChange,
  unreadMessages = false,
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
    <div className="portal-ui-root flex min-h-[min(70vh,900px)] max-w-full min-w-0 gap-6 overflow-x-hidden pb-[calc(7rem+env(safe-area-inset-bottom,0px))] lg:items-start lg:gap-8 lg:pb-4 xl:gap-10">
      <ClientSidebar
        activeSection={activeSection}
        mobileOpen={mobileNavOpen}
        onMobileClose={() => setMobileNavOpen(false)}
        onSectionChange={onSectionChange}
        unreadMessages={unreadMessages}
      />

      <div className="min-w-0 flex-1 lg:pl-1">
        <div className="ge-sticky-below-header sticky z-30 mb-5 flex items-center gap-3 rounded-2xl border border-forest-100 bg-[#ffffff] px-4 py-3 shadow-soft lg:px-5">
          <button
            aria-expanded={mobileNavOpen}
            className={cx(
              'inline-flex h-11 w-11 items-center justify-center rounded-xl border border-forest-200/90 bg-white lg:hidden',
              'text-forest-800 shadow-sm'
            )}
            onClick={() => setMobileNavOpen((o) => !o)}
            type="button"
          >
            <Menu aria-hidden className="h-5 w-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate font-display text-lg font-semibold text-forest-950 lg:text-xl">{activeLabel}</p>
          </div>
          <button
            aria-label={unreadMessages ? 'New reply in Messages' : 'Open Messages'}
            className={cx(
              'relative inline-flex h-10 w-10 items-center justify-center rounded-xl border shadow-sm transition',
              unreadMessages
                ? 'border-brand-300 bg-brand-50 text-brand-800'
                : 'border-forest-200 bg-white text-forest-600'
            )}
            onClick={() => onSectionChange('messages')}
            title="Messages"
            type="button"
          >
            <Bell aria-hidden className="h-4 w-4" />
            {unreadMessages ? (
              <span className="absolute -right-1 -top-1 inline-flex h-2.5 w-2.5 rounded-full bg-brand-600 ring-2 ring-white" />
            ) : null}
          </button>
        </div>

        <div className="min-w-0" id="client-trip-desk-active-section">
          {children}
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
  return <div className="space-y-8 lg:space-y-10">{children}</div>
}
