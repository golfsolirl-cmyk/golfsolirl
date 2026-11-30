/** Shared trip tracker steps + status labels (admin UI + emails). */

export const TRIP_TRACKER_STEPS = [
  { id: 'enquiry_received', label: 'Enquiry received' },
  { id: 'quote_sent', label: 'Quote sent' },
  { id: 'deposit_paid', label: 'Deposit paid' },
  { id: 'flights_confirmed', label: 'Flights confirmed' },
  { id: 'hotel_booked', label: 'Hotel booked' },
  { id: 'tee_times_booked', label: 'Tee times booked' },
  { id: 'transfers_booked', label: 'Transfers booked' },
  { id: 'balance_paid', label: 'Balance paid' },
  { id: 'documents_sent', label: 'Documents sent' },
  { id: 'trip_complete', label: 'Trip complete' }
]

/**
 * Status ids stay as DB values (`todo` | `doing` | `done` | `skip`).
 * Labels are plain English for tour operators and customer emails.
 */
export const TRIP_STEP_STATUSES = [
  {
    id: 'todo',
    label: 'Not started',
    helper: 'You have not started this step yet.'
  },
  {
    id: 'doing',
    label: 'In progress',
    helper: 'You are working on this now.'
  },
  {
    id: 'done',
    label: 'Complete',
    helper: 'This step is finished for the trip.'
  },
  {
    id: 'skip',
    label: 'Not needed',
    helper: 'This does not apply to this trip.'
  }
]

/** @param {string | null | undefined} status */
export function tripStepStatusLabel(status) {
  const found = TRIP_STEP_STATUSES.find((s) => s.id === status)
  return found?.label || 'Not started'
}
