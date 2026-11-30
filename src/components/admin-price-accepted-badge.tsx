import { formatDateDdMmYyyy, formatDateTimeDdMmYyyy } from '../lib/date-format-ie'
import {
  priceOfferAdminStatusLabel,
  priceOfferAdminUnpaidLabel,
  type PriceOfferStatus
} from '../lib/price-offer'
import { cx } from '../lib/utils'

type Props = {
  readonly status: PriceOfferStatus
  readonly customerName?: string | null
  readonly customerAcceptedAt?: string | null
  readonly paidAt?: string | null
  readonly refundedAt?: string | null
}

const chip =
  'inline-flex items-center rounded-full px-2.5 py-1 font-ge text-[0.65rem] font-bold uppercase tracking-wide'

export function AdminPriceAcceptedBadge({
  status,
  customerName,
  customerAcceptedAt,
  paidAt,
  refundedAt
}: Props) {
  const name = customerName?.trim() || 'Customer'

  if (status === 'accepted' && customerAcceptedAt) {
    return (
      <span className={cx(chip, 'bg-sky-100 text-sky-950')}>
        Accepted by {name} on {formatDateTimeDdMmYyyy(customerAcceptedAt)}
      </span>
    )
  }

  if (status === 'paid') {
    return (
      <span className={cx(chip, 'bg-forest-900 text-white')}>
        Paid
        {paidAt ? ` · ${formatDateDdMmYyyy(paidAt)}` : ''}
      </span>
    )
  }

  if (status === 'cancelled_unpaid') {
    return (
      <span className="inline-flex flex-wrap items-center gap-1.5">
        <span className={cx(chip, 'bg-rose-700 text-white')}>Cancelled</span>
        <span className={cx(chip, 'border border-forest-200 bg-white text-forest-700')}>
          {priceOfferAdminUnpaidLabel}
        </span>
      </span>
    )
  }

  if (status === 'refunded' && refundedAt) {
    return (
      <span className={cx(chip, 'bg-violet-100 text-violet-950')}>
        Refunded on {formatDateDdMmYyyy(refundedAt)}
      </span>
    )
  }

  if (status === 'refunded') {
    return <span className={cx(chip, 'bg-violet-100 text-violet-950')}>Refunded</span>
  }

  return (
    <span className={cx(chip, 'bg-forest-100 text-forest-900')}>{priceOfferAdminStatusLabel(status)}</span>
  )
}