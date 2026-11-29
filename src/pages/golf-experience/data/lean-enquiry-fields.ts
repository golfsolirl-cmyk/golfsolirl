import { BUNDLE_DURATIONS } from '../../../data/golf-holiday-bundles'
import type { ContentFormConfig, ContentFormField } from '../content-page-context'
import { golferGroupSizeSelectOptions, passengerCountSelectOptions } from './form-people-options'

/** Bundle picker options — Short breaks / Most popular / Full golf week. */
export const leanBundleSelectOptions = [
  ...BUNDLE_DURATIONS.flatMap((duration) =>
    duration.packages.map((pkg) => ({
      label: `${duration.badge}: ${pkg.name} · ${pkg.rounds} rounds`,
      value: `${duration.title} — ${pkg.name} (${pkg.rounds} rounds)`
    }))
  ),
  { label: 'Custom / not sure yet', value: 'Custom / not sure yet' }
] as const

/**
 * Essentials-only enquiry fields (Thomas feedback).
 * Name / email / phone stay in the form shell; these are the extra trip fields.
 * Copy speaks to the golf captain organising the group.
 */
export function leanTripFields(opts?: {
  readonly includeBundle?: boolean
  readonly peopleMode?: 'golfers' | 'passengers' | 'none'
  readonly notesPlaceholder?: string
  readonly notesRequired?: boolean
}): readonly ContentFormField[] {
  const includeBundle = opts?.includeBundle !== false
  const peopleMode = opts?.peopleMode ?? 'golfers'
  const notesPlaceholder =
    opts?.notesPlaceholder ??
    'Captain’s notes — courses you fancy, hotel style, flights, twin rooms…'

  const fields: ContentFormField[] = []
  if (includeBundle) {
    fields.push({
      id: 'bundleChoice',
      label: 'Captain’s package pick',
      type: 'select',
      required: false,
      options: [...leanBundleSelectOptions]
    })
  }
  fields.push(
    { id: 'travelDateFrom', label: 'Tee-off week start', type: 'date', required: false },
    { id: 'travelDateTo', label: 'Homeward date', type: 'date', required: false }
  )
  if (peopleMode === 'golfers') {
    fields.push({
      id: 'groupSize',
      label: 'Squad size (golfers)',
      type: 'select',
      required: true,
      options: golferGroupSizeSelectOptions
    })
  } else if (peopleMode === 'passengers') {
    fields.push({
      id: 'passengerCount',
      label: 'Riding with the bags',
      type: 'select',
      required: true,
      options: passengerCountSelectOptions
    })
  }
  fields.push({
    id: 'notes',
    label: 'Captain’s message',
    type: 'textarea',
    placeholder: notesPlaceholder,
    rows: 4,
    required: opts?.notesRequired ?? false
  })
  return fields
}

export function leanEnquiryFormConfig(opts?: {
  readonly badge?: string
  readonly submitLabel?: string
  readonly successTitle?: string
  readonly successBody?: string
  readonly includeBundle?: boolean
  readonly peopleMode?: 'golfers' | 'passengers' | 'none'
  readonly notesPlaceholder?: string
  readonly notesRequired?: boolean
  readonly submissionKind?: ContentFormConfig['submissionKind']
  readonly extraFields?: readonly ContentFormField[]
}): ContentFormConfig {
  return {
    badge: opts?.badge ?? 'Captain’s quote desk',
    submitLabel: opts?.submitLabel ?? 'Send it down the fairway',
    successTitle: opts?.successTitle ?? 'Brief received, Captain',
    successBody:
      opts?.successBody ??
      'Thanks — our Irish desk will reply with the next clear step for your squad’s trip.',
    submissionKind: opts?.submissionKind,
    fields: [
      ...(opts?.extraFields ?? []),
      ...leanTripFields({
        includeBundle: opts?.includeBundle,
        peopleMode: opts?.peopleMode,
        notesPlaceholder: opts?.notesPlaceholder,
        notesRequired: opts?.notesRequired
      })
    ]
  }
}
