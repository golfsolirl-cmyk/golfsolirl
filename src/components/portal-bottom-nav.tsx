import type { LucideIcon } from 'lucide-react'
import { cx } from '../lib/utils'

export type PortalBottomNavItem<T extends string> = {
  readonly id: T
  readonly label: string
  readonly icon: LucideIcon
  readonly badge?: boolean
}

type PortalBottomNavProps<T extends string> = {
  readonly items: readonly PortalBottomNavItem<T>[]
  readonly activeId: T
  readonly onChange: (id: T) => void
  readonly ariaLabel: string
}

export function PortalBottomNav<T extends string>({
  items,
  activeId,
  onChange,
  ariaLabel
}: PortalBottomNavProps<T>) {
  return (
    <nav
      aria-label={ariaLabel}
      className="portal-bottom-nav fixed inset-x-0 bottom-0 z-[80] border-t border-forest-200 bg-[#ffffff] pb-[max(0.5rem,env(safe-area-inset-bottom,0px))] pt-1 shadow-[0_-6px_24px_rgba(6,32,22,0.07)] lg:hidden"
    >
      <ul
        className={cx(
          'mx-auto grid max-w-2xl list-none gap-0 p-0',
          items.length === 2 && 'grid-cols-2',
          items.length === 3 && 'grid-cols-3',
          items.length === 4 && 'grid-cols-4',
          items.length === 5 && 'grid-cols-5',
          items.length >= 6 && 'grid-cols-6'
        )}
      >
        {items.map((item) => {
          const Icon = item.icon
          const active = item.id === activeId
          return (
            <li key={item.id}>
              <button
                aria-current={active ? 'page' : undefined}
                className={cx(
                  'relative flex min-h-11 w-full flex-col items-center justify-center gap-0.5 px-0.5 py-2 text-center transition duration-200 sm:gap-1 sm:px-1 sm:py-2.5',
                  active
                    ? 'bg-fairway-50 text-brand-800'
                    : 'text-forest-800 hover:text-forest-950'
                )}
                onClick={() => onChange(item.id)}
                type="button"
              >
                {active ? (
                  <span aria-hidden className="absolute left-1/2 top-0 h-1 w-8 -translate-x-1/2 rounded-full bg-brand-600 sm:w-10" />
                ) : null}
                <span className="relative inline-flex">
                  <Icon aria-hidden className={cx('h-5 w-5 sm:h-6 sm:w-6', active && 'text-brand-700')} strokeWidth={active ? 2.4 : 2} />
                  {item.badge ? (
                    <span className="absolute -right-1 -top-0.5 h-2.5 w-2.5 rounded-full bg-brand-500 ring-2 ring-white" />
                  ) : null}
                </span>
                <span
                  className={cx(
                    'portal-bottom-nav__label max-w-full px-0.5 font-bold leading-tight tracking-tight whitespace-nowrap',
                    active && 'text-brand-900'
                  )}
                >
                  {item.label}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
