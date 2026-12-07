import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, m } from 'framer-motion'
import { ChevronDown } from 'lucide-react'
import { prefetchRouteChunk } from '../../../lib/prefetch-route-chunk'
import { cx } from '../../../lib/utils'
import { GeBrandLockup } from '../components/brand-lockup'
import { GeButton } from '../components/ge-button'
import { primaryNav, type GeNavLink } from '../data/nav'
import { GeDualPhoneNavMobileButtons } from '../components/ge-dual-phone-contact'
import { GeMobileGlintIconButton, GeMobileMenuToggleIcon } from '../components/ge-mobile-glint-icon'
import { HeaderSignInButtons } from '../../../components/header-sign-in-buttons'
import { PreferredFirstNameControl } from '../../../components/preferred-first-name-control'
import { isChristmasThemeEnabled } from '../../../lib/christmas-theme'

/** Logged-in client/admin area: extra nav actions alongside primary marketing links. */
export interface GeNavbarPortalSlot {
  readonly variant: 'client' | 'admin' | 'driver'
  /** When true (e.g. profile is admin while on client dashboard), show link to admin dashboard. */
  readonly showAdminDashboardLink: boolean
  readonly onSignOut: () => void | Promise<void>
}

interface GeNavbarProps {
  /** Render mode: sticky cream bar only (no slide-down ribbon). */
  readonly mode?: 'auto'
  /** Dashboard / driver portal: append account actions; keep primary site nav. */
  readonly portalSlot?: GeNavbarPortalSlot
}

/**
 * Single slim header: phone · crest · menu (mobile) / nav + Get a quote (desktop).
 * Client/Admin and Get a quote live in the hamburger on mobile; no slide-down panel.
 */
export function GeNavbar({ mode: _mode = 'auto', portalSlot }: GeNavbarProps = {}) {
  const [isMenuOpen, setIsMenuOpen] = useState(false)
  const [openSubmenu, setOpenSubmenu] = useState<string | null>(null)
  const [menuMaxPx, setMenuMaxPx] = useState<number | null>(null)
  const chromeRef = useRef<HTMLDivElement>(null)
  const headerRef = useRef<HTMLElement>(null)

  /** Keep hero / page offsets locked to the real sticky header height. */
  useEffect(() => {
    const header = headerRef.current
    if (!header) return
    const publish = () => {
      const h = Math.ceil(header.getBoundingClientRect().height)
      if (h < 48) return
      document.documentElement.style.setProperty('--ge-fixed-header-h', `${h}px`)
    }
    publish()
    const ro = new ResizeObserver(publish)
    ro.observe(header)
    window.addEventListener('resize', publish, { passive: true })
    return () => {
      ro.disconnect()
      window.removeEventListener('resize', publish)
    }
  }, [])

  useEffect(() => {
    if (!isMenuOpen) return
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setIsMenuOpen(false)
    }
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const measure = () => {
      const bottom = chromeRef.current?.getBoundingClientRect().bottom ?? 0
      const next = Math.max(180, Math.round(window.innerHeight - bottom))
      setMenuMaxPx((current) => (current === next ? current : next))
    }
    measure()
    const chrome = chromeRef.current
    const observer = chrome ? new ResizeObserver(measure) : null
    if (chrome && observer) observer.observe(chrome)
    window.addEventListener('keydown', handleEscape)
    window.addEventListener('resize', measure)
    return () => {
      observer?.disconnect()
      document.body.style.overflow = previousOverflow
      window.removeEventListener('keydown', handleEscape)
      window.removeEventListener('resize', measure)
    }
  }, [isMenuOpen])

  const linkColor = 'text-gs-dark hover:text-gs-primary'
  const xmas = isChristmasThemeEnabled()

  return (
    <header
      ref={headerRef}
      data-site-header
      className={cx(
        'ge-navbar fixed inset-x-0 top-0 z-50 overflow-visible transition-all duration-300',
        xmas ? 'bg-white shadow-[0_2px_12px_rgba(2,56,22,0.06)]' : 'bg-cream shadow-[0_2px_12px_rgba(8,46,35,0.08)]'
      )}
    >
      <div ref={chromeRef}>
        <div
          className={cx(
            'relative mx-auto w-full max-w-[1340px] overflow-visible px-3 transition-all duration-300 sm:px-5',
            xmas ? 'max-lg:py-2.5 lg:py-2' : 'py-1.5 max-lg:py-2 lg:py-1',
            'max-lg:grid max-lg:grid-cols-[auto_minmax(0,1fr)_auto] max-lg:items-center max-lg:gap-x-3 max-lg:gap-y-0',
            'lg:flex lg:items-center lg:justify-between lg:gap-4'
          )}
        >
          <div className="relative z-20 flex shrink-0 items-center justify-self-start lg:hidden">
            <GeDualPhoneNavMobileButtons
              glint
              lines="irish"
              borderClass="border-ge-gray200 text-gs-green"
              hoverClass="hover:border-brand-700/70 hover:text-brand-700 hover:shadow-[0_0_0_1px_rgba(19, 96, 71,0.2)]"
            />
          </div>

          <a
            href="/#top"
            aria-label="GolfSol Ireland home"
            className={cx(
              'mx-auto flex min-w-0 justify-self-center transition-transform duration-300 lg:mx-0 lg:justify-self-auto lg:self-end',
              /* Christmas mobile: keep wordmark fully between phone + menu, never under either. */
              xmas
                ? 'relative z-10 max-lg:max-w-[calc(100vw-10rem)] max-lg:justify-center max-lg:overflow-hidden max-lg:px-1.5 lg:shrink-0 lg:overflow-visible'
                : 'max-w-full shrink-0 overflow-visible max-lg:px-1'
            )}
          >
            <GeBrandLockup tone="on-light" mode="sticky" />
          </a>

          <div className="relative z-20 flex shrink-0 items-center justify-self-end gap-2 lg:flex lg:min-w-0 lg:flex-1 lg:items-center lg:justify-end lg:gap-3 xl:gap-4">
            <nav
              aria-label="Primary navigation"
              className="hidden min-w-0 flex-nowrap items-center gap-x-3 lg:flex xl:gap-x-5"
            >
              {/* Client desk: logo + account actions only — marketing links clutter the signed-in trip desk.
                  Christmas: defer marketing links to xl so the whopper wordmark keeps room at 1024/1280. */}
              {portalSlot?.variant === 'client' ? null : (
                primaryNav.map((link) => (
                  <div className={xmas ? 'hidden xl:block' : undefined} key={link.label}>
                    <DesktopNavItem link={link} colorClass={linkColor} />
                  </div>
                ))
              )}
              {portalSlot ? <PortalNavActions portalSlot={portalSlot} layout="desktop" /> : null}
              {!portalSlot ? (
                <div className="flex shrink-0 flex-nowrap items-center gap-2.5 xl:gap-4">
                  <PreferredFirstNameControl layout="desktop" />
                  <a
                    href="/quote"
                    className="header-quote-btn inline-flex min-h-9 shrink-0 items-center justify-center whitespace-nowrap rounded-full border-2 border-[#e9d423] bg-[#f0b652] px-4 py-2 font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-[#013419] shadow-[0_6px_16px_rgba(163,115,39,0.22)]"
                  >
                    Get a quote
                  </a>
                </div>
              ) : null}
            </nav>

            <GeMobileGlintIconButton
              aria-label={isMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              aria-expanded={isMenuOpen}
              aria-controls="ge-mobile-menu"
              className={cx('shrink-0', xmas ? 'xl:hidden' : 'lg:hidden')}
              onClick={() => setIsMenuOpen((value) => !value)}
            >
              <GeMobileMenuToggleIcon open={isMenuOpen} />
            </GeMobileGlintIconButton>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {isMenuOpen ? (
          <m.div
            id="ge-mobile-menu"
            initial={{ opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18, ease: 'easeOut' }}
            style={menuMaxPx ? { maxHeight: menuMaxPx } : undefined}
            className={cx(
              'overflow-y-auto overscroll-contain border-t border-ge-gray100 bg-white',
              xmas ? 'xl:hidden' : 'lg:hidden'
            )}
          >
            <nav aria-label="Mobile navigation" className="mx-auto max-w-[1280px] px-5 py-4">
              {portalSlot?.variant === 'client' ? null : (
                <ul className="flex flex-col divide-y divide-ge-gray100">
                  {primaryNav.map((link) => (
                    <li key={link.label}>
                      {link.children?.length ? (
                        <div>
                          <button
                            type="button"
                            className="flex min-h-[48px] w-full items-center justify-between py-3 text-left font-ge text-sm font-bold uppercase tracking-[0.1em] text-gs-dark"
                            onClick={() =>
                              setOpenSubmenu((current) => (current === link.label ? null : link.label))
                            }
                            aria-expanded={openSubmenu === link.label}
                          >
                            <span>{link.label}</span>
                            <ChevronDown
                              className={cx(
                                'h-4 w-4 transition-transform',
                                openSubmenu === link.label ? 'rotate-180' : ''
                              )}
                            />
                          </button>
                          <AnimatePresence initial={false}>
                            {openSubmenu === link.label ? (
                              <m.ul
                                key="sublist"
                                initial={{ height: 0, opacity: 0 }}
                                animate={{ height: 'auto', opacity: 1 }}
                                exit={{ height: 0, opacity: 0 }}
                                transition={{ duration: 0.2 }}
                                className="overflow-hidden pb-3 pl-4"
                              >
                                {link.children.map((child) => (
                                  <li key={child.label}>
                                    <a
                                      href={child.href}
                                      className="block min-h-[44px] py-2 text-sm text-ge-gray500 hover:text-gs-green"
                                      onClick={() => setIsMenuOpen(false)}
                                      onFocus={() => prefetchRouteChunk(child.href)}
                                      onMouseEnter={() => prefetchRouteChunk(child.href)}
                                    >
                                      {child.label}
                                    </a>
                                  </li>
                                ))}
                              </m.ul>
                            ) : null}
                          </AnimatePresence>
                        </div>
                      ) : (
                        <a
                          href={link.href}
                          className="block min-h-[48px] py-3 font-ge text-sm font-bold uppercase tracking-[0.1em] text-gs-dark hover:text-gs-green"
                          onClick={() => setIsMenuOpen(false)}
                          onFocus={() => prefetchRouteChunk(link.href)}
                          onMouseEnter={() => prefetchRouteChunk(link.href)}
                        >
                          {link.label}
                        </a>
                      )}
                    </li>
                  ))}
                </ul>
              )}
              {portalSlot ? (
                <div className={portalSlot.variant === 'client' ? '' : 'mt-4 border-t border-ge-gray100 pt-4'}>
                  <p className="mb-2 text-[0.65rem] font-extrabold uppercase tracking-[0.2em] text-ge-gray500">
                    {portalSlot.variant === 'admin' ? 'Admin' : 'Your account'}
                  </p>
                  <PortalNavActions portalSlot={portalSlot} layout="mobile" />
                </div>
              ) : null}
              {!portalSlot ? (
                <div className="mt-4 space-y-3 border-t border-ge-gray100 pt-4">
                  <PreferredFirstNameControl
                    layout="mobile"
                    onNavigate={() => setIsMenuOpen(false)}
                  />
                  <HeaderSignInButtons layout="menu" onNavigate={() => setIsMenuOpen(false)} />
                  <GeButton
                    href="/quote"
                    size="md"
                    variant="gs-green"
                    className="w-full"
                    onClick={() => setIsMenuOpen(false)}
                  >
                    Get a quote
                  </GeButton>
                </div>
              ) : null}
            </nav>
          </m.div>
        ) : null}
      </AnimatePresence>
      {xmas ? (
        <div
          aria-hidden
          className="pointer-events-none absolute inset-x-0 bottom-0 z-[60] grid h-[9px] grid-rows-3"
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

function PortalNavActions({
  portalSlot,
  layout
}: {
  readonly portalSlot: GeNavbarPortalSlot
  readonly layout: 'desktop' | 'mobile'
}) {
  const { variant, showAdminDashboardLink, onSignOut } = portalSlot
  const wrap = layout === 'desktop' ? 'flex flex-wrap items-center gap-2 xl:gap-3' : 'flex flex-col gap-2'

  const btnSm =
    layout === 'desktop'
      ? 'ge-portal-dash-btn !min-h-0 !border-2 !border-gs-green/35 !bg-gs-green/8 !px-4 !py-2 !text-[0.68rem] !normal-case !tracking-[0.06em] !text-black hover:!bg-gs-green/14'
      : 'ge-portal-dash-btn !min-h-0 !w-full !justify-center !border-2 !border-gs-green/35 !bg-gs-green/8 !py-2.5 !text-[0.78rem] !normal-case !tracking-[0.06em] !text-black hover:!bg-gs-green/14'

  const btnGold =
    layout === 'desktop'
      ? '!min-h-0 !px-4 !py-2 !text-[0.68rem]'
      : '!min-h-0 !w-full !justify-center !py-2.5 !text-[0.78rem]'

  return (
    <div className={wrap}>
      {variant === 'driver' ? (
        <GeButton className={btnSm} href="/driver" size="sm" variant="outline-gs-green">
          Driver home
        </GeButton>
      ) : null}
      {variant === 'client' && showAdminDashboardLink ? (
        <GeButton className={btnSm} href="/admin" size="sm" variant="outline-gs-green">
          Admin dashboard
        </GeButton>
      ) : null}
      <GeButton className={btnGold} size="sm" variant="gs-green" type="button" onClick={() => void onSignOut()}>
        Sign out
      </GeButton>
    </div>
  )
}

function DesktopNavItem({ link, colorClass }: { readonly link: GeNavLink; readonly colorClass: string }) {
  const [open, setOpen] = useState(false)
  const hasChildren = Boolean(link.children?.length)

  return (
    <div
      className="relative"
      onMouseEnter={() => {
        if (hasChildren) setOpen(true)
        prefetchRouteChunk(link.href)
        link.children?.forEach((child) => prefetchRouteChunk(child.href))
      }}
      onMouseLeave={() => hasChildren && setOpen(false)}
      onFocus={() => {
        if (hasChildren) setOpen(true)
        prefetchRouteChunk(link.href)
      }}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
          setOpen(false)
        }
      }}
    >
      <a
        href={link.href}
        className={cx(
          'inline-flex items-center gap-1 whitespace-nowrap font-ge text-[0.78rem] font-bold uppercase tracking-[0.12em] transition-colors',
          colorClass
        )}
      >
        {link.label}
        {hasChildren ? <ChevronDown className="h-3 w-3" /> : null}
      </a>
      <AnimatePresence>
        {open && hasChildren && link.children ? (
          <m.div
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 6 }}
            transition={{ duration: 0.15 }}
            className="absolute left-1/2 top-full z-[55] mt-3 w-56 -translate-x-1/2 rounded-sm border border-ge-gray100 bg-white py-2 shadow-lg"
          >
            {link.children.map((child) => (
              <a
                key={child.label}
                href={child.href}
                className="block px-4 py-2.5 font-ge text-[0.78rem] font-semibold uppercase tracking-[0.1em] text-gs-dark hover:bg-ge-gray50 hover:text-gs-green"
                onFocus={() => prefetchRouteChunk(child.href)}
                onMouseEnter={() => prefetchRouteChunk(child.href)}
              >
                {child.label}
              </a>
            ))}
          </m.div>
        ) : null}
      </AnimatePresence>
    </div>
  )
}
