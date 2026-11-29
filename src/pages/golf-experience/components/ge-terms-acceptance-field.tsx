import { GeFormPrivacyNotice } from '../../../components/ge-form-privacy-notice'
import { PRIVACY_POLICY_PATH, TERMS_AND_CONDITIONS_PATH } from '../../../lib/terms-acceptance'
import { cx } from '../../../lib/utils'

type GeTermsAcceptanceFieldProps = {
  readonly checked: boolean
  readonly onChange: (checked: boolean) => void
  readonly id?: string
  readonly className?: string
  readonly tone?: 'light' | 'dark'
}

export function GeTermsAcceptanceField({
  checked,
  onChange,
  id = 'ge-terms-acceptance',
  className,
  tone = 'light'
}: GeTermsAcceptanceFieldProps) {
  const isDark = tone === 'dark'

  return (
    <div className={cx('space-y-2.5', className)}>
      <div
        className={cx(
          'flex items-start gap-3 rounded-xl border px-3.5 py-3 font-ge text-[0.98rem] leading-relaxed sm:text-[1rem]',
          isDark
            ? 'border-forest-800 bg-forest-950 text-white'
            : 'border-ge-gray200 bg-ge-gray50 text-gs-dark'
        )}
      >
        <input
          id={id}
          name={id}
          type="checkbox"
          checked={checked}
          onChange={(e) => onChange(e.target.checked)}
          aria-required="true"
          className={cx(
            'mt-0.5 h-4 w-4 shrink-0 cursor-pointer rounded border focus:ring-2',
            isDark
              ? 'border-white/40 bg-forest-950 text-brand-600 focus:ring-brand-500/40'
              : 'border-ge-gray300 text-gs-green focus:ring-gs-green/25'
          )}
        />
        <label htmlFor={id} className="cursor-pointer">
          I agree to the{' '}
          <a
            href={TERMS_AND_CONDITIONS_PATH}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={cx(
              'font-bold underline underline-offset-2',
              isDark ? 'text-[#f4dfa6] hover:text-white' : 'text-gs-green hover:text-brand-800'
            )}
          >
            terms and conditions
          </a>{' '}
          for Golf Sol Ireland bookings. I have read the{' '}
          <a
            href={PRIVACY_POLICY_PATH}
            target="_blank"
            rel="noopener noreferrer"
            onClick={(e) => e.stopPropagation()}
            className={cx(
              'font-bold underline underline-offset-2',
              isDark ? 'text-[#f4dfa6] hover:text-white' : 'text-gs-green hover:text-brand-800'
            )}
          >
            privacy policy
          </a>
          .
        </label>
      </div>
      <GeFormPrivacyNotice tone={tone} />
    </div>
  )
}
