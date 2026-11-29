import { CaptainFieldHint } from './captain-field-hint'
import { PREFERRED_FIRST_NAME_MAX_LEN, SURNAME_MAX_LEN } from '../lib/preferred-first-name'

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
}

/**
 * First name + Surname — First name may be prefilled from localStorage preferred name.
 * Callers join both into `fullName` for the enquiry / email payload.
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
  withHint = true
}: CaptainNameFieldsProps) {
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
        onChange={(e) => onFirstNameChange(e.target.value)}
      />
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
          onChange={(e) => onSurnameChange(e.target.value)}
        />
      </label>
    </div>
  )
}
