import { useMemo, useState } from 'react'

function toPrivacyEmbedSrc(raw: string): string | null {
  const url = raw.trim()
  if (!url) return null

  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')

    if (host === 'youtu.be') {
      const id = parsed.pathname.split('/').filter(Boolean)[0]
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
    }

    if (host === 'youtube.com' || host === 'm.youtube.com' || host === 'youtube-nocookie.com') {
      const shorts = parsed.pathname.match(/^\/shorts\/([^/]+)/)
      if (shorts?.[1]) return `https://www.youtube-nocookie.com/embed/${shorts[1]}`
      const embed = parsed.pathname.match(/^\/embed\/([^/]+)/)
      if (embed?.[1]) return `https://www.youtube-nocookie.com/embed/${embed[1]}`
      const id = parsed.searchParams.get('v')
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : null
    }

    if (host === 'vimeo.com' || host === 'player.vimeo.com') {
      const parts = parsed.pathname.split('/').filter(Boolean)
      const id = host === 'player.vimeo.com' ? parts[1] : parts[0]
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null
    }
  } catch {
    return null
  }

  return null
}

/** Lazy privacy-enhanced YouTube / Vimeo embed — renders nothing when URL is empty or invalid. */
export function CourseFlyoverEmbed({
  videoUrl,
  title = 'Course flyover'
}: {
  readonly videoUrl: string
  readonly title?: string
}) {
  const embedSrc = useMemo(() => toPrivacyEmbedSrc(videoUrl), [videoUrl])
  const [activated, setActivated] = useState(false)

  if (!embedSrc) return null

  return (
    <section className="border-t border-chrome-200/80 bg-white py-12 sm:py-14" aria-label={title}>
      <div className="mx-auto max-w-[860px] px-5 sm:px-8">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
          Course flyover
        </p>
        <h2 className="mt-2 font-ge text-[1.35rem] font-extrabold text-gs-dark sm:text-[1.5rem]">{title}</h2>
        <div className="relative mt-5 aspect-video overflow-hidden rounded-2xl bg-gs-dark/95 ring-1 ring-gs-dark/10">
          {activated ? (
            <iframe
              title={title}
              src={embedSrc}
              className="absolute inset-0 h-full w-full"
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
              loading="lazy"
              referrerPolicy="strict-origin-when-cross-origin"
            />
          ) : (
            <button
              type="button"
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-gs-dark px-6 text-center text-cream focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 focus-visible:ring-inset"
              onClick={() => setActivated(true)}
            >
              <span className="font-ge text-sm font-extrabold uppercase tracking-[0.14em]">Load video</span>
              <span className="max-w-sm font-ge text-sm leading-6 text-cream/75">
                Opens a privacy-enhanced embed (YouTube nocookie or Vimeo). No tracking scripts are added by
                this page until you load the player.
              </span>
            </button>
          )}
        </div>
      </div>
    </section>
  )
}
