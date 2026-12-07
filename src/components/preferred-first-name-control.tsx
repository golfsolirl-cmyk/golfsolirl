import { usePreferredFirstName } from '../hooks/use-preferred-first-name'
import { cx } from '../lib/utils'

type PreferredFirstNameControlProps = {
  readonly layout?: 'desktop' | 'mobile' | 'inline'
  readonly className?: string
  /** Close a parent menu before opening the name prompt. */
  readonly onNavigate?: () => void
}

/**
 * Unobtrusive “Not Thomas? Change” control — only when a preferred name is stored.
 */
export function PreferredFirstNameControl({
  layout = 'inline',
  className,
  onNavigate
}: PreferredFirstNameControlProps) {
  const { firstName, change, ready } = usePreferredFirstName()
  if (!ready || !firstName) return null

  const base =
    layout === 'desktop'
      ? 'hidden max-w-none shrink-0 whitespace-nowrap font-ge text-[0.68rem] font-semibold leading-none text-ge-gray500 underline-offset-2 hover:text-gs-green hover:underline lg:inline-flex lg:items-center lg:self-center'
      : layout === 'mobile'
        ? 'inline-flex max-w-full whitespace-nowrap py-2 text-left font-ge text-sm font-semibold text-ge-gray500 underline-offset-2 hover:text-gs-green hover:underline'
        : 'inline-flex shrink-0 items-center whitespace-nowrap font-ge text-sm font-semibold text-ge-gray500 underline-offset-2 hover:text-gs-green hover:underline'

  return (
    <button
      aria-label={`Not ${firstName}? Change your preferred first name`}
      className={cx(base, className)}
      onClick={() => {
        onNavigate?.()
        change()
      }}
      type="button"
    >
      Not {firstName}? Change
    </button>
  )
}
