import { CompareBoard } from '../../components/creative/compare-board'
import { NAMED_HERO_IMAGE_SETS } from '../../lib/page-hero-images'
import { usePageMeta } from '../../lib/use-page-meta'
import { CreativePageShell } from './creative-page-shell'

export function ComparePage() {
  usePageMeta({
    title: 'Compare Golf Courses & Hotels | GolfSol Ireland',
    description:
      'Compare two or three Costa del Sol courses or hotels side by side using the attributes we already publish — then add them toward a quote.',
    canonicalPath: '/compare',
    ogImage: NAMED_HERO_IMAGE_SETS.fairwayCoastal.desktop,
    ogImageAlt: NAMED_HERO_IMAGE_SETS.fairwayCoastal.alt
  })

  return (
    <CreativePageShell
      ariaLabel="Compare courses and hotels"
      images={NAMED_HERO_IMAGE_SETS.fairwayCoastal}
      kicker="Plan smarter"
      title="Compare courses or hotels"
      lead="Side-by-side attributes from our existing data. Missing fields show Ask us — never invented facts."
      primaryCta={{ label: 'Start comparing', href: '#compare-heading' }}
      secondaryCta={{ label: 'Trip map', href: '/trip-map' }}
      sourcePage="/compare"
    >
      <CompareBoard />
    </CreativePageShell>
  )
}
