import { Bell, Menu, X } from 'lucide-react'
import { BrandLogoPicture } from './brand-logo-picture'
import { GOLFSOL_BRAND_LOGO_INTRINSIC } from '../lib/brand-logo-assets'
import { isChristmasThemeEnabled } from '../lib/christmas-theme'
import { cx } from '../lib/utils'

type ClientPortalAppHeaderProps = {
  readonly firstName: string
  readonly bookingRef: string | null
  readonly tripDatesLine: string | null
  readonly sectionLabel: string
  readonly menuOpen: boolean
  readonly onMenuToggle: () => void
  readonly unreadMessages?: boolean
  readonly onOpenMessages: () => void
}

/**
 * Compact app-style top bar for the client desk — logo, name/ref, menu, messages.
 */
export function ClientPortalAppHeader({
  firstName,
  bookingRef,
  tripDatesLine,
  sectionLabel,
  menuOpen,
  onMenuToggle,
  unreadMessages = false,
  onOpenMessages
}: ClientPortalAppHeaderProps) {
  const name = firstName.trim()
  const ref = bookingRef?.trim() ?? ''
  // Ref only in the bar — trip dates live on Plan / Home cards so the ref never truncates.
  const meta = ref ? `Ref ${ref}` : sectionLabel
  void tripDatesLine

  return (
    <header
      className="client-portal-app-header fixed inset-x-0 top-0 z-[70] border-b border-forest-200/90 bg-[#ffffff] pt-[env(safe-area-inset-top,0px)] shadow-[0_1px_0_rgba(6,32,22,0.04),0_8px_24px_rgba(6,32,22,0.06)]"
      data-client-header="app"
    >
      <div className="mx-auto flex h-[var(--client-app-header-h)] w-full max-w-[1680px] items-center gap-2.5 px-3 sm:gap-3.5 sm:px-6 lg:px-8">
        <button
          aria-expanded={menuOpen}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          className={cx(
            'inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-forest-200 bg-[#ffffff]',
            'text-forest-800 shadow-sm lg:hidden'
          )}
          onClick={onMenuToggle}
          type="button"
        >
          {menuOpen ? <X aria-hidden className="h-5 w-5" /> : <Menu aria-hidden className="h-5 w-5" />}
        </button>

        <BrandLogoPicture
          alt="Golf Sol Ireland"
          christmasVariant="compact"
          className="h-11 w-auto max-w-[14rem] shrink-0 bg-transparent object-contain sm:h-12 sm:max-w-[16.5rem]"
          height={GOLFSOL_BRAND_LOGO_INTRINSIC.height}
          width={GOLFSOL_BRAND_LOGO_INTRINSIC.width}
        />

        <div className="min-w-0 flex-1 leading-tight">
          <p className="truncate font-display text-[1.05rem] font-semibold tracking-tight text-forest-950 sm:text-lg">
            {name || 'Your trip desk'}
          </p>
          <p
            className="mt-0.5 font-ge text-[0.7rem] leading-snug text-forest-600 [overflow-wrap:anywhere] sm:text-sm"
            title={meta}
          >
            {meta}
          </p>
        </div>

        <button
          aria-label={unreadMessages ? 'New reply in Messages' : 'Open Messages'}
          className={cx(
            'relative inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border shadow-sm transition',
            unreadMessages
              ? 'border-brand-300 bg-brand-50 text-brand-800'
              : 'border-forest-200 bg-[#ffffff] text-forest-600'
          )}
          onClick={onOpenMessages}
          title="Messages"
          type="button"
        >
          <Bell aria-hidden className="h-4 w-4" />
          {unreadMessages ? (
            <span className="absolute -right-1 -top-1 inline-flex h-2.5 w-2.5 rounded-full bg-brand-600 ring-2 ring-white" />
          ) : null}
        </button>
      </div>
      {isChristmasThemeEnabled() ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[1] grid h-[9px] grid-rows-3"
          data-gsol-van-stripe=""
        >
          <span className="bg-[#e9d423]" />
          <span className="bg-[#bcd11b]" />
          <span className="bg-[#0b4d3b]" />
        </div>
      ) : null}
    </header>
  )
}
