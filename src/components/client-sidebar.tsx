import {
  Barcode,
  CreditCard,
  FileText,
  Gift,
  LayoutDashboard,
  MapPin,
  MessageCircle,
  Phone,
  type LucideIcon
} from 'lucide-react'
import { BrandLogoPicture } from './brand-logo-picture'
import { GOLFSOL_BRAND_LOGO_INTRINSIC } from '../lib/brand-logo-assets'
import { cx } from '../lib/utils'

export type ClientPortalSectionId =
  | 'home'
  | 'trip'
  | 'payments'
  | 'messages'
  | 'contact'
  | 'documents'
  | 'pass'
  | 'perks'

export type ClientSidebarItem = {
  readonly id: ClientPortalSectionId
  readonly label: string
  readonly description: string
  readonly icon: LucideIcon
}

export const CLIENT_SIDEBAR_ITEMS: readonly ClientSidebarItem[] = [
  { id: 'home', label: 'Overview', description: 'What needs your attention next', icon: LayoutDashboard },
  { id: 'trip', label: 'My trip', description: 'Dates, hotel, courses, and day-by-day map', icon: MapPin },
  { id: 'payments', label: 'Payments & receipts', description: 'Accept prices, pay, and download PDFs', icon: CreditCard },
  { id: 'messages', label: 'Requests', description: 'Extra transfers and messages to us', icon: MessageCircle },
  { id: 'documents', label: 'Documents', description: 'Quotes and letters from Golf Sol', icon: FileText },
  { id: 'contact', label: 'Contact us', description: 'Phone, WhatsApp, and your details', icon: Phone },
  { id: 'pass', label: 'Trip pass', description: 'Show this to your driver', icon: Barcode },
  { id: 'perks', label: 'Extras', description: 'Deals on the Costa', icon: Gift }
] as const

const CLIENT_NAV_GROUPS: readonly {
  readonly label: string
  readonly ids: readonly ClientPortalSectionId[]
}[] = [
  { label: 'Start here', ids: ['home', 'trip', 'payments'] },
  { label: 'Help & files', ids: ['messages', 'documents', 'contact'] },
  { label: 'On the day', ids: ['pass', 'perks'] }
]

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
        'group relative flex w-full items-start gap-3 rounded-2xl px-3 py-3 text-left transition',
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
      <span className="min-w-0 flex-1 pt-0.5">
        <span className={cx('block text-base font-semibold leading-tight', active ? 'text-forest-950' : 'text-forest-900')}>
          {item.label}
        </span>
        <span className={cx('mt-1 block text-sm leading-snug', active ? 'font-medium text-forest-800' : 'text-forest-600')}>
          {item.description}
        </span>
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
  const select = (id: ClientPortalSectionId) => {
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
          'fixed inset-y-0 left-0 z-50 flex w-[min(100vw-2.5rem,20rem)] flex-col border-r border-forest-100 bg-offwhite shadow-xl transition-transform duration-300 lg:sticky lg:top-6 lg:z-auto lg:max-h-[calc(100vh-3rem)] lg:w-[18.5rem] lg:shrink-0 lg:translate-x-0 lg:self-start lg:rounded-[1.75rem] lg:border lg:shadow-soft',
          mobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        )}
      >
        <div className="flex items-center gap-3 border-b border-forest-100 px-5 py-5">
          <BrandLogoPicture
            alt="Golf Sol Ireland"
            className="h-10 w-auto object-contain"
            height={GOLFSOL_BRAND_LOGO_INTRINSIC.height}
            width={GOLFSOL_BRAND_LOGO_INTRINSIC.width}
          />
          <div className="min-w-0">
            <p className="font-ge text-[0.65rem] font-extrabold uppercase tracking-[0.16em] text-brand-600">
              Golf Sol Ireland
            </p>
            <p className="truncate text-sm font-bold text-forest-950">Your trip desk</p>
          </div>
        </div>
        <nav aria-label="Client portal sections" className="flex flex-1 flex-col gap-5 overflow-y-auto px-3 py-4">
          {CLIENT_NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 pb-2 text-[0.7rem] font-bold uppercase tracking-[0.18em] text-forest-500">
                {group.label}
              </p>
              <div className="flex flex-col gap-1">
                {group.ids.map((id) => {
                  const item = CLIENT_SIDEBAR_ITEMS.find((row) => row.id === id)
                  if (!item) return null
                  return (
                    <NavButton
                      active={activeSection === item.id}
                      badge={item.id === 'messages' && unreadMessages}
                      item={item}
                      key={item.id}
                      onSelect={() => select(item.id)}
                    />
                  )
                })}
              </div>
            </div>
          ))}
        </nav>
      </aside>
    </>
  )
}
