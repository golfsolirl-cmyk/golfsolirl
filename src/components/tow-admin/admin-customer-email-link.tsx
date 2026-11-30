import { cx } from '../../lib/utils'
import { useAdminBlockedEmails } from './admin-blocked-emails-context'

type Props = {
  readonly email: string | null | undefined
  readonly className?: string
  readonly title?: string
  /** When set, overrides context (e.g. after a local block/unblock). */
  readonly blocked?: boolean
}

/** Clickable customer email → admin Customer lookup (not mailto). Shows Blocked badge when listed. */
export function AdminCustomerEmailLink({ email, className, title, blocked }: Props) {
  const value = typeof email === 'string' ? email.trim() : ''
  const { isBlocked } = useAdminBlockedEmails()
  if (!value || !value.includes('@')) return null

  const showBlocked = blocked ?? isBlocked(value)

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <a
        href={`/admin/lookup?email=${encodeURIComponent(value)}`}
        className={cx('text-gs-green hover:underline', className)}
        title={title || 'Find everything linked to this email'}
        onClick={(e) => e.stopPropagation()}
      >
        {value}
      </a>
      {showBlocked ? (
        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-rose-800">
          Blocked
        </span>
      ) : null}
    </span>
  )
}
