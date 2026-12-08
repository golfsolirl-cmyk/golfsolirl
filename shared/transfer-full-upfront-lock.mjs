/**
 * Whether a non-admin update must keep `next_available_driver` unchanged.
 *
 * That flag is the full-upfront switch: true means Monzo and Stripe ask for the
 * whole quote, false means a deposit (default 20%). Guests may set it when they
 * create a request. After a payable quote, or once any money is recorded, only
 * admin / service_role may change it. Otherwise a guest can clear the flag and
 * pay a deposit on a trip the desk priced as pay-in-full.
 *
 * Mirrors the guard in
 * supabase/migrations/20261208120000_transfer_bookings_lock_full_upfront_flag.sql.
 *
 * @param {{ admin_price_eur?: unknown, payment_status?: unknown } | null | undefined} row
 */
export const clientUpdateMustKeepNextAvailableDriver = (row) => {
  const price = Number(row?.admin_price_eur)
  if (Number.isFinite(price) && price >= 0.5) {
    return true
  }
  const pay = String(row?.payment_status ?? 'unpaid')
    .trim()
    .toLowerCase()
  return pay !== 'unpaid'
}
