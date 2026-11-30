/**
 * Attach client-safe driver contact to transfer bookings.
 * Only when payment_status === 'paid' and an assignment has a name/phone.
 * Never returns driver_email to the client.
 */
import { computePhoneUniquenessKey } from './phone-e164.mjs'

export const isTransferPaidInFull = (paymentStatus) =>
  String(paymentStatus ?? '')
    .trim()
    .toLowerCase() === 'paid'

export const normalizeDriverPhoneForStorage = (raw) => {
  const trimmed = typeof raw === 'string' ? raw.trim() : ''
  if (!trimmed) return null
  const e164 = computePhoneUniquenessKey(trimmed)
  if (e164) return e164
  // Allow Spanish/Irish numbers that didn't normalize — store trimmed display form (max 32).
  if (trimmed.replace(/[^\d+]/g, '').length >= 9) {
    return trimmed.slice(0, 32)
  }
  return null
}

export const clientVisibleDriverContact = ({ paymentStatus, driverName, driverPhone }) => {
  if (!isTransferPaidInFull(paymentStatus)) return null
  const name = String(driverName ?? '').trim() || null
  const phone = String(driverPhone ?? '').trim() || null
  if (!name && !phone) return null
  return { name, phone }
}

/**
 * @param {import('@supabase/supabase-js').SupabaseClient} admin
 * @param {Array<Record<string, unknown>>} bookings
 */
export const attachClientDriverContacts = async (admin, bookings) => {
  if (!Array.isArray(bookings) || bookings.length === 0) return bookings

  const paidIds = bookings
    .filter((b) => isTransferPaidInFull(b.payment_status))
    .map((b) => String(b.id))
    .filter(Boolean)

  /** @type {Map<string, { driver_name: string | null, driver_phone: string | null }>} */
  const byBooking = new Map()

  if (paidIds.length > 0) {
    const { data, error } = await admin
      .from('transfer_driver_assignments')
      .select('transfer_booking_id, driver_name, driver_phone, sent_at')
      .in('transfer_booking_id', paidIds)
      .order('sent_at', { ascending: false })

    if (error) {
      // Column may not exist until migration is applied — fail soft (no contact leaked).
      if (!/driver_phone|column/i.test(error.message ?? '')) {
        console.warn('[portal-driver-contact]', error.message)
      }
    } else {
      for (const row of data ?? []) {
        const id = String(row.transfer_booking_id || '')
        if (!id || byBooking.has(id)) continue
        byBooking.set(id, {
          driver_name: row.driver_name ?? null,
          driver_phone: row.driver_phone ?? null
        })
      }
    }
  }

  return bookings.map((b) => {
    const id = String(b.id || '')
    const assignment = byBooking.get(id)
    const driver_contact = clientVisibleDriverContact({
      paymentStatus: b.payment_status,
      driverName: assignment?.driver_name,
      driverPhone: assignment?.driver_phone
    })
    return { ...b, driver_contact: driver_contact ?? null }
  })
}
