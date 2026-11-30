import {
  Car,
  CreditCard,
  FileText,
  Home,
  MapPin,
  MessageCircle,
  type LucideIcon
} from 'lucide-react'
import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { BrandLogoPicture } from './brand-logo-picture'
import { GOLFSOL_BRAND_LOGO_INTRINSIC } from '../lib/brand-logo-assets'
import { cx } from '../lib/utils'

/** All section ids that may still be set in state / deep links. */
export type ClientPortalSectionId =
  | 'home'
  | 'trip'
  | 'transfers'
  | 'payments'
  | 'messages'
  | 'contact'
  | 'documents'
  | 'pass'
  | 'perks'

/** Primary nav destinations (Home · Plan · Transfers · Pay · Inbox · Docs). */
export type ClientPortalNavId = 'home' | 'trip' | 'transfers' | 'payments' | 'messages' | 'documents'

export type ClientSidebarItem = {
  readonly id: ClientPortalNavId
  readonly label: string
  readonly icon: LucideIcon
}

/** Map folded sections onto the primary nav items. */
export function clientNavIdForSection(section: ClientPortalSectionId): ClientPortalNavId {
  if (section === 'contact') return 'messages'
  if (section === 'pass' || section === 'perks') return 'trip'
  if (
    section === 'home' ||
    section === 'trip' ||
    section === 'transfers' ||
    section === 'payments' ||
    section === 'messages' ||
    section === 'documents'
  ) {
    return section
  }
  return 'home'
}

export const CLIENT_SIDEBAR_ITEMS: readonly ClientSidebarItem[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'trip', label: 'Planner', icon: MapPin },
  { id: 'transfers', label: 'Transfers', icon: Car },
  { id: 'payments', label: 'Payments', icon: CreditCard },
  { id: 'messages', label: 'Messages', icon: MessageCircle },
  { id: 'documents', label: 'Documents', icon: FileText }
] as const

/** @deprecated Prefer CLIENT_SIDEBAR_ITEMS — kept for any legacy description lookups. */
export const CLIENT_SIDEBAR_DESCRIPTIONS: Record<ClientPortalNavId, string> = {
  home: 'What needs your attention next',
  trip: 'Day-by-day plan',
  transfers: 'Route maps and pickup details',
  payments: 'Accept prices and pay',
  messages: 'Requests and contact',
  documents: 'Quotes and letters'
}

type ClientSidebarProps = {
  readonly activeSection: ClientPortalSectionId
  readonly onSectionChange: (id: ClientPortalSectionId) => void
  readonly mobileOpen: boolean
  readonly onMobileClose: () => void
  readonly unreadMessages?: boolean
  readonly onSignOut?: () => void | Promise<void>
  readonly showAdminLink?: boolean
}

function NavButton({
  item,
  active,
  badge,
  onSelect
}: {
  readonly item: ClientSidebarItem
  readonly active: boolean
  readonly badge?: boolean
  readonly onSelect: () => void
}) {
  const Icon = item.icon
  return (
    <button
      aria-current={active ? 'page' : undefined}
      className={cx(
        'group relative flex min-h-11 w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition',
        active
          ? 'bg-fairway-50 text-forest-950 ring-1 ring-fairway-400/80 shadow-sm'
          : 'text-forest-900 hover:bg-forest-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fairway-400'
      )}
      onClick={onSelect}
      type="button"
    >
      {active ? (
        <span aria-hidden className="absolute bottom-2 left-0 top-2 w-1 rounded-full bg-fairway-700" />
      ) : null}
      <span
        className={cx(
          'relative flex h-9 w-9 shrink-0 items-center justify-center rounded-lg',
          active ? 'bg-fairway-800 text-white' : 'bg-forest-100 text-forest-700 group-hover:bg-fairway-100'
        )}
      >
        <Icon aria-hidden className="h-4 w-4" />
        {badge ? (
          <span className="absolute -right-1 -top-1 inline-flex h-2.5 w-2.5 rounded-full bg-brand-500 ring-2 ring-white" />
        ) : null}
      </span>
      <span className={cx('text-base font-semibold', active ? 'text-forest-950' : 'text-forest-900')}>
        {item.label}
      </span>
    </button>
  )
}

function SidebarBody({
  navActive,
  unreadMessages,
  onSelect,
  onSignOut,
  showAdminLink,
  showMobileBrand
}: {
  readonly navActive: ClientPortalNavId
  readonly unreadMessages: boolean
  readonly onSelect: (id: ClientPortalNavId) => void
  readonly onSignOut?: () => void | Promise<void>
  readonly showAdminLink: boolean
  readonly showMobileBrand: boolean
}) {
  return (
    <>
      {showMobileBrand ? (
        <div className="flex items-center gap-3 border-b border-forest-100 bg-[#ffffff] px-5 py-4">
          <BrandLogoPicture
            alt="Golf Sol Ireland"
            className="h-9 w-auto object-contain"
            height={GOLFSOL_BRAND_LOGO_INTRINSIC.height}
            width={GOLFSOL_BRAND_LOGO_INTRINSIC.width}
          />
          <p className="truncate text-sm font-bold text-forest-950">Menu</p>
        </div>
      ) : null}
      <nav aria-label="Client portal sections" className="flex flex-1 flex-col gap-1 overflow-y-auto bg-[#ffffff] px-3 py-4">
        {CLIENT_SIDEBAR_ITEMS.map((item) => (
          <NavButton
            active={navActive === item.id}
            badge={item.id === 'messages' && unreadMessages}
            item={item}
            key={item.id}
            onSelect={() => onSelect(item.id)}
          />
        ))}
      </nav>
      <div className="mt-auto space-y-2 border-t border-forest-100 bg-[#ffffff] px-3 py-4">
        {showAdminLink ? (
          <a
            className="flex min-h-11 items-center justify-center rounded-xl border border-forest-200 px-3 text-sm font-semibold text-forest-900 hover:bg-forest-50"
            href="/admin"
          >
            Admin dashboard
          </a>
        ) : null}
        {onSignOut ? (
          <button
            className="flex min-h-11 w-full items-center justify-center rounded-xl bg-forest-900 px-3 text-sm font-semibold text-white hover:bg-forest-800"
            onClick={() => void onSignOut()}
            type="button"
          >
            Sign out
          </button>
        ) : null}
      </div>
    </>
  )
}

export function ClientMobileMenuDrawer({
  activeSection,
  onSectionChange,
  mobileOpen,
  onMobileClose,
  unreadMessages = false,
  onSignOut,
  showAdminLink = false
}: ClientSidebarProps) {
  const navActive = clientNavIdForSection(activeSection)
  const select = (id: ClientPortalNavId) => {
    onSectionChange(id)
    onMobileClose()
  }

  useEffect(() => {
    if (!mobileOpen) return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onMobileClose()
    }
    window.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [mobileOpen, onMobileClose])

  const drawer = (
    <>
      {mobileOpen ? (
        <button
          aria-label="Dismiss menu"
          className="client-portal-menu-backdrop fixed inset-x-0 bottom-0 z-[55] lg:hidden"
          data-client-menu-backdrop=""
          onClick={onMobileClose}
          style={{
            backgroundColor: 'rgba(6, 32, 22, 0.55)',
            top: 'calc(var(--client-app-header-h) + env(safe-area-inset-top, 0px))'
          }}
          type="button"
        />
      ) : null}
      <aside
        aria-hidden={!mobileOpen}
        className={cx(
          // Sit below the fixed app header so drawer chrome never covers name/ref.
          // Portal to body + solid fill so page content cannot show through.
          'fixed bottom-0 left-0 z-[60] flex w-[min(100vw-2.5rem,18rem)] flex-col border-r border-forest-100 shadow-2xl transition-transform duration-300 lg:hidden',
          'top-[calc(var(--client-app-header-h)+env(safe-area-inset-top,0px))]',
          'isolate bg-[#ffffff]',
          mobileOpen ? 'translate-x-0' : 'pointer-events-none -translate-x-full'
        )}
        data-client-menu-panel=""
        style={{ backgroundColor: '#ffffff' }}
      >
        <SidebarBody
          navActive={navActive}
          onSelect={select}
          onSignOut={onSignOut}
          showAdminLink={showAdminLink}
          showMobileBrand
          unreadMessages={unreadMessages}
        />
      </aside>
    </>
  )

  if (typeof document === 'undefined') return null
  return createPortal(drawer, document.body)
}

/** Desktop sticky nav column — only rendered from lg up inside the content flex row. */
export function ClientSidebar({
  activeSection,
  onSectionChange,
  onMobileClose,
  unreadMessages = false,
  onSignOut,
  showAdminLink = false
}: ClientSidebarProps) {
  const navActive = clientNavIdForSection(activeSection)
  const select = (id: ClientPortalNavId) => {
    onSectionChange(id)
    onMobileClose()
  }

  return (
    <aside className="sticky top-[calc(var(--client-app-header-h)+env(safe-area-inset-top,0px)+0.75rem)] z-auto hidden max-h-[calc(100vh-var(--client-app-header-h)-env(safe-area-inset-top,0px)-1.5rem)] w-[15.5rem] shrink-0 flex-col self-start rounded-2xl border border-forest-100 bg-[#ffffff] shadow-soft lg:flex">
      <SidebarBody
        navActive={navActive}
        onSelect={select}
        onSignOut={onSignOut}
        showAdminLink={showAdminLink}
        showMobileBrand={false}
        unreadMessages={unreadMessages}
      />
    </aside>
  )
}
