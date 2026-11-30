/**
 * Client mirror of `shared/price-offer.mjs`.
 */
import * as raw from '../../shared/price-offer.mjs'

export const PRICE_OFFER_KINDS = raw.PRICE_OFFER_KINDS as readonly [
  'extra_transfer',
  'transfer_booking',
  'portal_invoice',
  'interest_ticket',
  'desk_quote',
  'package_build'
]

export const PRICE_OFFER_STATUSES = raw.PRICE_OFFER_STATUSES as readonly [
  'priced',
  'accepted',
  'paid',
  'refunded',
  'cancelled_unpaid',
  'declined'
]

export const PRICE_OFFER_REMINDER_HOURS = Number(raw.PRICE_OFFER_REMINDER_HOURS)
export const PRICE_OFFER_CANCEL_HOURS = Number(raw.PRICE_OFFER_CANCEL_HOURS)

export const PRICE_OFFER_KIND_LABELS = raw.PRICE_OFFER_KIND_LABELS as Readonly<Record<string, string>>

export const PRICE_OFFER_ADMIN_FILTERS = raw.PRICE_OFFER_ADMIN_FILTERS as readonly {
  readonly value: string
  readonly label: string
}[]

export const priceOfferCancelledDetail = String(raw.priceOfferCancelledDetail)
export const priceOfferAdminUnpaidLabel = String(raw.priceOfferAdminUnpaidLabel)

export const isPriceOfferKind = raw.isPriceOfferKind as (value: unknown) => boolean
export const isPriceOfferStatus = raw.isPriceOfferStatus as (value: unknown) => boolean
export const roundEur2 = raw.roundEur2 as (n: number) => number
export const parseEurAmount = raw.parseEurAmount as (raw: unknown) => number | null
export const amountsMatchEur = raw.amountsMatchEur as (a: unknown, b: unknown) => boolean

export const assertPriceOfferAcceptPayload = raw.assertPriceOfferAcceptPayload as (
  payload: Record<string, unknown>,
  offer: { amountEur: number }
) =>
  | { ok: true; expectedAmountEur: number }
  | { ok: false; code: string; message: string }

export const assertPriceOfferQuestionMessage = raw.assertPriceOfferQuestionMessage as (
  raw: unknown
) => { ok: true; message: string } | { ok: false; code: string; message: string }

export const priceOfferReminderDueAt = raw.priceOfferReminderDueAt as (
  acceptedAt: string | Date,
  now?: Date
) => Date | null

export const priceOfferCancelDueAt = raw.priceOfferCancelDueAt as (
  acceptedAt: string | Date,
  now?: Date
) => Date | null

export const isPriceOfferReminderDue = raw.isPriceOfferReminderDue as (
  row: Record<string, unknown>,
  now?: Date
) => boolean

export const isPriceOfferCancelDue = raw.isPriceOfferCancelDue as (
  row: Record<string, unknown>,
  now?: Date
) => boolean

export const isMissingPriceOffersError = raw.isMissingPriceOffersError as (error: unknown) => boolean
export const priceOfferStatusLabel = raw.priceOfferStatusLabel as (status: unknown) => string
export const priceOfferAdminStatusLabel = raw.priceOfferAdminStatusLabel as (status: unknown) => string
export const isPriceOfferFrozen = raw.isPriceOfferFrozen as (status: unknown) => boolean
export const isPriceOfferExcludedFromPayTimers = raw.isPriceOfferExcludedFromPayTimers as (
  row: Record<string, unknown>
) => boolean

export type PriceOfferKind = (typeof PRICE_OFFER_KINDS)[number]
export type PriceOfferStatus = (typeof PRICE_OFFER_STATUSES)[number]

export type PriceOfferRow = {
  readonly id: string
  readonly kind: PriceOfferKind
  readonly source_id: string
  readonly owner_id: string
  readonly title: string
  readonly summary: string
  readonly amount_eur: number
  readonly currency: string
  readonly payment_reference: string
  readonly status: PriceOfferStatus
  readonly price_sent_at: string
  readonly customer_accepted_at: string | null
  readonly accepted_amount_eur: number | null
  readonly payment_reminder_sent_at?: string | null
  readonly paid_at: string | null
  readonly paid_by?: string | null
  readonly payment_method?: string
  readonly cancelled_at: string | null
  readonly question_message?: string
  readonly receipt_number: string | null
  readonly receipt_sent_at?: string | null
  readonly refunded_at: string | null
  readonly refund_note?: string
  readonly refund_receipt_number: string | null
  readonly refund_receipt_sent_at?: string | null
  readonly created_at: string
  readonly updated_at: string
}

export type PriceOfferAcceptCardOffer = Pick<
  PriceOfferRow,
  | 'id'
  | 'kind'
  | 'title'
  | 'summary'
  | 'amount_eur'
  | 'status'
  | 'customer_accepted_at'
  | 'paid_at'
  | 'refunded_at'
  | 'cancelled_at'
  | 'receipt_number'
  | 'refund_receipt_number'
  | 'payment_reference'
  | 'price_sent_at'
  | 'accepted_amount_eur'
>

export type PriceOfferAdminRow = PriceOfferRow & {
  readonly customer?: {
    readonly id?: string
    readonly full_name?: string | null
    readonly email?: string | null
    readonly phone?: string | null
    readonly account_reference_id?: string | null
  } | null
}