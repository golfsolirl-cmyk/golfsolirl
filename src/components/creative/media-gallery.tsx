import { useEffect, useId, useState } from 'react'
import { ChevronLeft, ChevronRight, X } from 'lucide-react'
import { AnimatePresence, m } from 'framer-motion'
import { FocusTrapDialog } from '../focus-trap-dialog'
import { cx } from '../../lib/utils'

export interface GalleryImage {
  readonly src: string
  readonly alt: string
  readonly caption?: string
}

/** Multi-image strip with lightbox — renders nothing when there are no images. */
export function MediaGallery({
  images,
  heading = 'Photo gallery',
  className
}: {
  readonly images: readonly GalleryImage[]
  readonly heading?: string
  readonly className?: string
}) {
  const titleId = useId()
  const [openIndex, setOpenIndex] = useState<number | null>(null)

  useEffect(() => {
    if (openIndex === null) return
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [openIndex])

  if (images.length === 0) return null

  const active = openIndex !== null ? images[openIndex] : null

  return (
    <section
      className={cx('border-t border-chrome-200/80 bg-white py-12 sm:py-14', className)}
      aria-labelledby={titleId}
    >
      <div className="mx-auto max-w-[960px] px-5 sm:px-8">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
          Gallery
        </p>
        <h2 id={titleId} className="mt-2 font-ge text-[1.35rem] font-extrabold text-gs-dark sm:text-[1.5rem]">
          {heading}
        </h2>

        <ul className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4">
          {images.map((image, index) => (
            <li key={`${image.src}-${index}`}>
              <button
                type="button"
                onClick={() => setOpenIndex(index)}
                className="group relative block w-full overflow-hidden rounded-2xl bg-ge-gray50 text-left ring-1 ring-gs-dark/8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                aria-label={`Open photo ${index + 1}: ${image.caption ?? image.alt}`}
              >
                <img
                  src={image.src}
                  alt={image.alt}
                  loading="lazy"
                  decoding="async"
                  className="aspect-[4/3] h-full w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                />
              </button>
            </li>
          ))}
        </ul>
      </div>

      <AnimatePresence>
        {active && openIndex !== null ? (
          <m.div
            key="media-lightbox"
            className="fixed inset-0 z-[80] flex items-center justify-center bg-gs-dark/92 p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpenIndex(null)}
          >
            <FocusTrapDialog
              active
              labelledBy={`${titleId}-lightbox`}
              onClose={() => setOpenIndex(null)}
              className="relative w-full max-w-4xl"
            >
              <div
                role="presentation"
                className="relative"
                onClick={(event) => event.stopPropagation()}
              >
                <button
                  type="button"
                  className="absolute -top-12 right-0 inline-flex h-11 w-11 items-center justify-center rounded-full bg-white/10 text-cream hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
                  aria-label="Close gallery"
                  onClick={() => setOpenIndex(null)}
                >
                  <X className="h-5 w-5" aria-hidden />
                </button>

                {images.length > 1 ? (
                  <>
                    <button
                      type="button"
                      className="absolute left-0 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-cream hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:-left-14"
                      aria-label="Previous photo"
                      onClick={() =>
                        setOpenIndex((i) => (i === null ? i : (i - 1 + images.length) % images.length))
                      }
                    >
                      <ChevronLeft className="h-5 w-5" aria-hidden />
                    </button>
                    <button
                      type="button"
                      className="absolute right-0 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-cream hover:bg-white/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 sm:-right-14"
                      aria-label="Next photo"
                      onClick={() => setOpenIndex((i) => (i === null ? i : (i + 1) % images.length))}
                    >
                      <ChevronRight className="h-5 w-5" aria-hidden />
                    </button>
                  </>
                ) : null}

                <figure>
                  <img
                    src={active.src}
                    alt={active.alt}
                    className="mx-auto max-h-[75vh] w-auto max-w-full rounded-xl object-contain"
                  />
                  <figcaption id={`${titleId}-lightbox`} className="mt-3 text-center font-ge text-sm text-cream/85">
                    {active.caption ?? active.alt}
                    {images.length > 1 ? (
                      <span className="ml-2 text-cream/55">
                        {openIndex + 1} / {images.length}
                      </span>
                    ) : null}
                  </figcaption>
                </figure>
              </div>
            </FocusTrapDialog>
          </m.div>
        ) : null}
      </AnimatePresence>
    </section>
  )
}
