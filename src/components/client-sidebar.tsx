import {
  Car,
  CreditCard,
  FileText,
  Home,
  MapPin,
  MessageCircle,
  type LucideIcon
} from 'lucide-react'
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
        'group relative flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition',
        active
          ? 'bg-fairway-50/90 ring-1 ring-fairway-200/80'
          : 'hover:bg-forest-50/80 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-fairway-400'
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
          active ? 'bg-fairway-800 text-white' : 'bg-forest-100/80 text-forest-700 group-hover:bg-fairway-100'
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

export function ClientSidebar({
  activeSection,
  onSectionChange,
  mobileOpen,
  onMobileClose,
  unreadMessages = false
}: ClientSidebarProps) {
  const navActive = clientNavIdForSection(activeSection)

  const select = (id: ClientPortalNavId) => {
    onSectionChange(id)
    onMobileClose()
  }

  return (
    <>
      {mobileOpen ? (
        <button
          aria-label="Close menu"
          className="fixed inset-0 z-40 bg-forest-950/40 lg:hidden"
          onClick={onMobileClose}
          type="button"
        />
      ) : null}

      <aside
        className={cx(
          'fixed inset-y-0 left-0 z-50 flex w-[min(100vw-2.5rem,18rem)] flex-col border-r border-forest-100 bg-offwhite shadow-xl transition-transform duration-300 lg:sticky lg:top-6 lg:z-auto lg:max-h-[calc(100vh-3rem)] lg:w-[16rem] lg:shrink-0 lg:translate-x-0 lg:self-start lg:rounded-[1.75rem] lg:border lg:shadow-soft',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex items-center gap-3 border-b border-forest-100 px-5 py-4">
          <BrandLogoPicture
            alt="Golf Sol Ireland"
            className="h-9 w-auto object-contain"
            height={GOLFSOL_BRAND_LOGO_INTRINSIC.height}
            width={GOLFSOL_BRAND_LOGO_INTRINSIC.width}
          />
          <p className="truncate text-sm font-bold text-forest-950">Trip desk</p>
        </div>
        <nav aria-label="Client portal sections" className="flex flex-1 flex-col gap-1 overflow-y-auto px-3 py-4">
          {CLIENT_SIDEBAR_ITEMS.map((item) => (
            <NavButton
              active={navActive === item.id}
              badge={item.id === 'messages' && unreadMessages}
              item={item}
              key={item.id}
              onSelect={() => select(item.id)}
            />
          ))}
        </nav>
      </aside>
    </>
  )
}
