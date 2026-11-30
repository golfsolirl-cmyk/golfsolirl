type InlineFieldMessageProps = {
  readonly children: string
  readonly tone?: 'error' | 'info'
  readonly id?: string
}

/** Short friendly validation / adjustment note under a form control. */
export function InlineFieldMessage({ children, tone = 'error', id }: InlineFieldMessageProps) {
  if (!children.trim()) return null
  const colour =
    tone === 'info'
      ? 'text-gs-green'
      : 'text-red-800'
  return (
    <p
      id={id}
      role={tone === 'error' ? 'alert' : 'status'}
      className={`mt-1.5 font-ge text-sm font-semibold leading-snug ${colour}`}
    >
      {children}
    </p>
  )
}
