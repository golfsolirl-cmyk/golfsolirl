import { CaptainFieldHint } from './captain-field-hint'
import {
  PREFERRED_FIRST_NAME_MAX_LEN,
  SURNAME_MAX_LEN,
  sanitizePreferredFirstName,
  sanitizeSurname
} from '../lib/preferred-first-name'
import { InlineFieldMessage } from './inline-field-message'
import { validatePersonNamePart } from '../lib/form-logical-validation'

type CaptainNameFieldsProps = {
  readonly firstName: string
  readonly surname: string
  readonly onFirstNameChange: (value: string) => void
  readonly onSurnameChange: (value: string) => void
  readonly labelClass: string
  readonly inputClass: string
  readonly required?: boolean
  readonly idPrefix?: string
  /** When false, skip the captain speech-bubble on first name (dense layouts). */
  readonly withHint?: boolean
  /** Show inline letters-only errors while typing / after blur. */
  readonly showInlineErrors?: boolean
}

/**
 * First name + Surname — First name may be prefilled from localStorage preferred name.
 * Callers join both into `fullName` for the enquiry / email payload.
 * Input is stripped to letters / spaces / hyphens / apostrophes.
 */
export function CaptainNameFields({
  firstName,
  surname,
  onFirstNameChange,
  onSurnameChange,
  labelClass,
  inputClass,
  required = true,
  idPrefix = 'captain',
  withHint = true,
  showInlineErrors = true
}: CaptainNameFieldsProps) {
  const firstErr =
    showInlineErrors && firstName.trim()
      ? validatePersonNamePart(firstName, 'First name')
      : null
  const surnameErr =
    showInlineErrors && surname.trim() ? validatePersonNamePart(surname, 'Surname') : null

  const firstField = (
    <label className="block" htmlFor={`${idPrefix}-first-name`}>
      <span className={labelClass}>First name</span>
      <input
        id={`${idPrefix}-first-name`}
        className={inputClass}
        autoComplete="given-name"
        inputMode="text"
        maxLength={PREFERRED_FIRST_NAME_MAX_LEN}
        name="firstName"
        required={required}
        placeholder="e.g. Thomas"
        value={firstName}
        aria-invalid={firstErr && !firstErr.ok ? true : undefined}
        onChange={(e) => {
          const next = e.target.value
          const cleaned = sanitizePreferredFirstName(next)
          // Allow intermediate typing (spaces) — keep raw letters filter without forcing capitalise mid-edit
          const soft = next
            .normalize('NFKC')
            .replace(/[^\p{L}\s'\-]/gu, '')
            .slice(0, PREFERRED_FIRST_NAME_MAX_LEN)
          onFirstNameChange(soft.length ? soft : cleaned ?? '')
        }}
        onBlur={() => {
          const cleaned = sanitizePreferredFirstName(firstName)
          if (cleaned && cleaned !== firstName) onFirstNameChange(cleaned)
        }}
      />
      {firstErr && !firstErr.ok ? <InlineFieldMessage>{firstErr.message}</InlineFieldMessage> : null}
    </label>
  )

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {withHint ? <CaptainFieldHint fieldId="fullName">{firstField}</CaptainFieldHint> : firstField}
      <label className="block" htmlFor={`${idPrefix}-surname`}>
        <span className={labelClass}>Surname</span>
        <input
          id={`${idPrefix}-surname`}
          className={inputClass}
          autoComplete="family-name"
          inputMode="text"
          maxLength={SURNAME_MAX_LEN}
          name="surname"
          required={required}
          placeholder="Surname"
          value={surname}
          aria-invalid={surnameErr && !surnameErr.ok ? true : undefined}
          onChange={(e) => onSurnameChange(sanitizeSurname(e.target.value) || e.target.value.replace(/[^\p{L}\s'\-]/gu, '').slice(0, SURNAME_MAX_LEN))}
          onBlur={() => {
            const cleaned = sanitizeSurname(surname)
            if (cleaned !== surname) onSurnameChange(cleaned)
          }}
        />
        {surnameErr && !surnameErr.ok ? (
          <InlineFieldMessage>{surnameErr.message}</InlineFieldMessage>
        ) : null}
      </label>
    </div>
  )
}
