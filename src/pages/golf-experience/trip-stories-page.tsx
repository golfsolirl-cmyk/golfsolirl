import { CUSTOMER_TRIP_PHOTOS } from '../../data/customer-trip-photos'
import { hasTripStories, TRIP_STORIES } from '../../data/trip-stories'
import { NAMED_HERO_IMAGE_SETS } from '../../lib/page-hero-images'
import { usePageMeta } from '../../lib/use-page-meta'
import { MediaGallery } from '../../components/creative/media-gallery'
import { CreativePageShell } from './creative-page-shell'
import { GeButton } from './components/ge-button'

export function TripStoriesPage() {
  const withStories = hasTripStories()

  usePageMeta({
    title: withStories
      ? 'Irish Society Trip Stories | GolfSol Ireland'
      : 'Trip Stories Coming Soon | GolfSol Ireland',
    description: withStories
      ? 'Real Irish society trips to the Costa del Sol — hotels, courses, and words from the groups who travelled with us.'
      : 'Irish society trip stories are coming soon. Been on a trip with Golf Sol Ireland? Share your photos.',
    canonicalPath: '/trip-stories',
    ogImage: NAMED_HERO_IMAGE_SETS.fairwayCoastal.desktop,
    ogImageAlt: NAMED_HERO_IMAGE_SETS.fairwayCoastal.alt
  })

  return (
    <CreativePageShell
      ariaLabel="Trip stories"
      images={NAMED_HERO_IMAGE_SETS.fairwayCoastal}
      kicker="Irish groups"
      title={withStories ? 'Society trip stories' : 'Stories coming soon'}
      lead={
        withStories
          ? 'Real groups, real Costa weeks — shared with permission.'
          : 'Been on a trip with us? Share your photos and we will feature the societies who want to be named.'
      }
      primaryCta={{ label: 'Get a quote', href: '/quote' }}
      secondaryCta={{ label: 'Past trip gallery', href: '/#past-customers' }}
      sourcePage="/trip-stories"
    >
      {withStories ? (
        <section className="border-t border-chrome-200/80 bg-white py-14 sm:py-16">
          <div className="mx-auto max-w-[960px] space-y-14 px-5 sm:px-8">
            {TRIP_STORIES.map((story) => (
              <article key={story.id} className="border-b border-gs-dark/8 pb-12 last:border-b-0">
                <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
                  {story.seasonLabel}
                </p>
                <h2 className="mt-2 font-ge text-[1.4rem] font-extrabold text-gs-dark">{story.groupName}</h2>
                <p className="mt-2 font-ge text-sm text-ge-gray600">
                  {story.hotel} · {story.courses.join(', ')}
                </p>
                <blockquote className="mt-5 font-ge text-lg leading-8 text-gs-dark">
                  “{story.quote}”
                </blockquote>
                {story.photos.length > 0 ? (
                  <div className="mt-6">
                    <MediaGallery
                      heading={`${story.groupName} photos`}
                      images={story.photos.map((p) => ({
                        src: p.src,
                        alt: p.alt,
                        caption: p.caption
                      }))}
                    />
                  </div>
                ) : null}
              </article>
            ))}
          </div>
        </section>
      ) : (
        <section className="border-t border-chrome-200/80 bg-cream/60 py-14 sm:py-16">
          <div className="mx-auto max-w-[720px] px-5 text-center sm:px-8">
            <h2 className="font-ge text-[1.35rem] font-extrabold text-gs-dark sm:text-[1.5rem]">
              Stories coming soon
            </h2>
            <p className="mt-3 font-ge text-base leading-7 text-ge-gray600">
              Been on a trip with us? Share your photos and a short note from the group — we only publish
              stories with permission, and we never invent society names.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <GeButton href="/contact" variant="gs-green">
                Share your trip
              </GeButton>
              <GeButton href="/#past-customers" variant="outline-gs-green">
                Browse past-customer gallery
              </GeButton>
            </div>
          </div>
        </section>
      )}

      {/* Reuse past-customer photos as a gallery only — not as fake named stories. */}
      <MediaGallery
        heading="Past customer trip gallery"
        images={CUSTOMER_TRIP_PHOTOS.map((p) => ({
          src: p.src,
          alt: p.alt,
          caption: p.caption
        }))}
      />
    </CreativePageShell>
  )
}
