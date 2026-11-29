import { SITE_INSTAGRAM } from '../../data/site-media-config'

function InstagramGlyph({ className }: { readonly className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" className={className}>
      <path d="M12 7.2A4.8 4.8 0 1 0 12 16.8 4.8 4.8 0 0 0 12 7.2Zm0 7.9a3.1 3.1 0 1 1 0-6.2 3.1 3.1 0 0 1 0 6.2Zm5.1-8.2a1.1 1.1 0 1 1-2.2 0 1.1 1.1 0 0 1 2.2 0ZM12 4.4c-2 0-2.3 0-3.1.1a4.7 4.7 0 0 0-3.4 3.4c-.1.8-.1 1.1-.1 3.1s0 2.3.1 3.1a4.7 4.7 0 0 0 3.4 3.4c.8.1 1.1.1 3.1.1s2.3 0 3.1-.1a4.7 4.7 0 0 0 3.4-3.4c.1-.8.1-1.1.1-3.1s0-2.3-.1-3.1a4.7 4.7 0 0 0-3.4-3.4c-.8-.1-1.1-.1-3.1-.1Zm0 1.6c2 0 2.2 0 3 .1a3.1 3.1 0 0 1 2.2 2.2c.1.8.1 1 .1 3s0 2.2-.1 3a3.1 3.1 0 0 1-2.2 2.2c-.8.1-1 .1-3 .1s-2.2 0-3-.1a3.1 3.1 0 0 1-2.2-2.2c-.1-.8-.1-1-.1-3s0-2.2.1-3a3.1 3.1 0 0 1 2.2-2.2c.8-.1 1-.1 3-.1Z" />
    </svg>
  )
}

/** Hidden when handle is empty. */
export function InstagramFollowBlock({
  className
}: {
  readonly className?: string
}) {
  if (!SITE_INSTAGRAM.handle.trim()) return null

  return (
    <aside
      className={
        className ??
        'border-t border-chrome-200/80 bg-cream/70 px-5 py-10 sm:px-8'
      }
      aria-label="Follow Golf Sol Ireland on Instagram"
    >
      <div className="mx-auto flex max-w-[720px] flex-col items-start gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
            Instagram
          </p>
          <p className="mt-1.5 font-ge text-base leading-7 text-ge-gray600">
            Follow @{SITE_INSTAGRAM.handle} for trip photos and Costa del Sol updates.
          </p>
        </div>
        <a
          href={SITE_INSTAGRAM.profileUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex min-h-11 items-center gap-2 rounded-full bg-gs-green px-5 font-ge text-sm font-bold uppercase tracking-[0.1em] text-white hover:bg-brand-800"
        >
          <InstagramGlyph className="h-4 w-4" />
          Follow on Instagram
        </a>
      </div>
    </aside>
  )
}
