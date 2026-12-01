export const PRICE_OFFER_KINDS: readonly string[]
export const PRICE_OFFER_STATUSES: readonly string[]
export const PRICE_OFFER_REMINDER_HOURS: number
export const PRICE_OFFER_CANCEL_HOURS: number
export const PRICE_OFFER_KIND_LABELS: Readonly<Record<string, string>>

export function isPriceOfferKind(value: unknown): boolean
export function isPriceOfferStatus(value: unknown): boolean
export function roundEur2(n: number): number
export function parseEurAmount(raw: unknown): number | null
export function amountsMatchEur(a: unknown, b: unknown): boolean

export function assertPriceOfferAcceptPayload(
  payload: Record<string, unknown>,
  offer: { amountEur: number }
): { ok: true; expectedAmountEur: number } | { ok: false; code: string; message: string }

export function assertPriceOfferQuestionMessage(
  raw: unknown
): { ok: true; message: string } | { ok: false; code: string; message: string }

export function priceOfferReminderDueAt(acceptedAt: string | Date, now?: Date): Date | null
export function priceOfferCancelDueAt(acceptedAt: string | Date, now?: Date): Date | null
export function isPriceOfferReminderDue(row: Record<string, unknown>, now?: Date): boolean
export function isPriceOfferCancelDue(row: Record<string, unknown>, now?: Date): boolean
export function isMissingPriceOffersError(error: { message?: string } | null | undefined): boolean
export function priceOfferStatusLabel(status: unknown): string
export const priceOfferCancelledDetail: string
export function priceOfferAdminStatusLabel(status: unknown): string
export const priceOfferAdminUnpaidLabel: string
export const PRICE_OFFER_ADMIN_FILTERS: readonly { readonly value: string; readonly label: string }[]
export function isPriceOfferFrozen(status: unknown): boolean
export function isPriceOfferExcludedFromPayTimers(row: Record<string, unknown>): boolean
export function priceOfferHasSettledPayment(row: Record<string, unknown> | null | undefined): boolean
export function sourceSettlementForPriceOffer(
  kind: string,
  row: Record<string, unknown> | null | undefined
): 'paid' | 'partial' | 'refunded' | 'open'
export function priceOfferTimerGuard(
  offer: Record<string, unknown>,
  settlement: 'paid' | 'partial' | 'refunded' | 'open' | 'unknown'
): 'skip' | 'reconcile_paid' | 'hold' | 'run'
