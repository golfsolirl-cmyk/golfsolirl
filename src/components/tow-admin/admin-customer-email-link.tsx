import { cx } from '../../lib/utils'

type Props = {
  readonly email: string | null | undefined
  readonly className?: string
  readonly title?: string
}

/** Clickable customer email → admin Customer lookup (not mailto). */
export function AdminCustomerEmailLink({ email, className, title }: Props) {
  const value = typeof email === 'string' ? email.trim() : ''
  if (!value || !value.includes('@')) return null

  return (
    <a
      href={`/admin/lookup?email=${encodeURIComponent(value)}`}
      className={cx('text-gs-green hover:underline', className)}
      title={title || 'Find everything linked to this email'}
      onClick={(e) => e.stopPropagation()}
    >
      {value}
    </a>
  )
}
