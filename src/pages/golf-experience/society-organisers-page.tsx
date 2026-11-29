import { MalagaWeatherChart } from '../../components/creative/malaga-weather-chart'
import {
  SOCIETY_COMPETITION_FORMATS,
  SOCIETY_PACKING_CHECKLIST,
  SOCIETY_SAMPLE_WEEK
} from '../../data/society-organiser-content'
import { NAMED_HERO_IMAGE_SETS } from '../../lib/page-hero-images'
import { usePageMeta } from '../../lib/use-page-meta'
import { CreativePageShell } from './creative-page-shell'
import { GeButton } from './components/ge-button'

export function SocietyOrganisersPage() {
  usePageMeta({
    title: 'Society Organisers Hub | Sample Week, Packing & Competition Night | GolfSol Ireland',
    description:
      'A practical hub for Irish golf society captains — sample week outline, printable packing checklist, competition formats, and Costa del Sol weather averages.',
    canonicalPath: '/society-organisers',
    ogImage: NAMED_HERO_IMAGE_SETS.fairwayCoastal.desktop,
    ogImageAlt: NAMED_HERO_IMAGE_SETS.fairwayCoastal.alt
  })

  return (
    <CreativePageShell
      ariaLabel="Society organisers hub"
      images={NAMED_HERO_IMAGE_SETS.fairwayCoastal}
      kicker="Society captains"
      title="Society organisers hub"
      lead="A sample week outline, packing checklist, and competition-night formats — then ask us to help arrange the pieces that fit your group."
      primaryCta={{ label: 'Sample week', href: '#sample-week' }}
      secondaryCta={{ label: 'Get a quote', href: '/quote' }}
      sourcePage="/society-organisers"
    >
      <section id="sample-week" className="border-t border-chrome-200/80 bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[860px] px-5 sm:px-8">
          <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
            Sample week
          </p>
          <h2 className="mt-2 font-ge text-[1.4rem] font-extrabold text-gs-dark sm:text-[1.6rem]">
            A generic Costa week outline
          </h2>
          <p className="mt-3 max-w-[40rem] font-ge text-base leading-7 text-ge-gray600">
            No prices — just a calm shape many Irish societies use. We tailor nights, rounds and transfers to
            your dates.
          </p>
          <ol className="mt-8 space-y-5">
            {SOCIETY_SAMPLE_WEEK.map((day) => (
              <li key={day.day} className="grid gap-1 border-l border-brand-500/30 pl-5 sm:grid-cols-[7rem_1fr] sm:gap-4">
                <span className="font-ge text-[0.72rem] font-extrabold uppercase tracking-[0.12em] text-brand-700">
                  {day.day}
                </span>
                <div>
                  <h3 className="font-ge text-lg font-extrabold text-gs-dark">{day.title}</h3>
                  <p className="mt-1 font-ge text-[0.95rem] leading-6 text-ge-gray600">{day.detail}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="packing-checklist" className="border-t border-chrome-200/80 bg-cream/60 py-14 sm:py-16">
        <div className="mx-auto max-w-[860px] px-5 sm:px-8">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
                Packing
              </p>
              <h2 className="mt-2 font-ge text-[1.4rem] font-extrabold text-gs-dark sm:text-[1.6rem]">
                Printable packing checklist
              </h2>
            </div>
            <GeButton
              variant="outline-gs-green"
              size="sm"
              className="print:hidden"
              onClick={() => window.print()}
            >
              Print checklist
            </GeButton>
          </div>
          <ul className="mt-8 columns-1 gap-8 sm:columns-2">
            {SOCIETY_PACKING_CHECKLIST.map((item) => (
              <li
                key={item}
                className="mb-3 break-inside-avoid font-ge text-[0.95rem] leading-6 text-gs-dark before:mr-2 before:content-['☐']"
              >
                {item}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section id="competition-night" className="border-t border-chrome-200/80 bg-white py-14 sm:py-16">
        <div className="mx-auto max-w-[860px] px-5 sm:px-8">
          <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
            Competition night
          </p>
          <h2 className="mt-2 font-ge text-[1.4rem] font-extrabold text-gs-dark sm:text-[1.6rem]">
            Formats &amp; printable scorecard
          </h2>
          <p className="mt-3 max-w-[40rem] font-ge text-base leading-7 text-ge-gray600">
            We can help arrange a competition-night room or markers — ask us. Golf Sol Ireland does not run
            prize nights as a hosted event; these formats are for your society to use.
          </p>

          <ul className="mt-8 space-y-6">
            {SOCIETY_COMPETITION_FORMATS.map((format) => (
              <li key={format.name} className="rounded-2xl bg-cream/70 p-5 ring-1 ring-gs-dark/8 sm:p-6">
                <h3 className="font-ge text-lg font-extrabold text-gs-dark">{format.name}</h3>
                <p className="mt-2 font-ge text-[0.95rem] leading-6 text-ge-gray600">{format.summary}</p>
                <p className="mt-2 font-ge text-sm font-semibold text-gs-dark">{format.scoringHint}</p>
              </li>
            ))}
          </ul>

          <div className="mt-10 overflow-x-auto rounded-2xl ring-1 ring-gs-dark/10">
            <table className="w-full min-w-[720px] border-collapse bg-white font-ge text-sm">
              <caption className="border-b border-gs-dark/10 px-4 py-3 text-left font-ge text-sm font-bold text-gs-dark">
                Printable scorecard template — fill in player names and hole scores
              </caption>
              <thead>
                <tr className="bg-cream/80 text-[0.68rem] font-extrabold uppercase tracking-[0.1em] text-ge-gray500">
                  <th scope="col" className="px-3 py-2 text-left">
                    Hole
                  </th>
                  {Array.from({ length: 9 }, (_, i) => (
                    <th key={i} scope="col" className="px-2 py-2 text-center">
                      {i + 1}
                    </th>
                  ))}
                  <th scope="col" className="px-2 py-2 text-center">
                    Out
                  </th>
                  {Array.from({ length: 9 }, (_, i) => (
                    <th key={i + 9} scope="col" className="px-2 py-2 text-center">
                      {i + 10}
                    </th>
                  ))}
                  <th scope="col" className="px-2 py-2 text-center">
                    In
                  </th>
                  <th scope="col" className="px-2 py-2 text-center">
                    Tot
                  </th>
                </tr>
              </thead>
              <tbody>
                {['Player A', 'Player B', 'Player C', 'Player D'].map((label) => (
                  <tr key={label} className="border-t border-gs-dark/8">
                    <th scope="row" className="px-3 py-3 text-left font-semibold text-gs-dark">
                      {label}
                    </th>
                    {Array.from({ length: 20 }, (_, i) => (
                      <td key={i} className="h-10 border-l border-gs-dark/6 px-1" />
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 print:hidden">
            <GeButton variant="outline-gs-green" size="sm" onClick={() => window.print()}>
              Print scorecard
            </GeButton>
          </div>
        </div>
      </section>

      <MalagaWeatherChart />
    </CreativePageShell>
  )
}
