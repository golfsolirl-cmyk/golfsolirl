import { MALAGA_CLIMATE_MONTHS, MALAGA_CLIMATE_SOURCE } from '../../data/malaga-climate'
import { cx } from '../../lib/utils'

const maxHigh = Math.max(...MALAGA_CLIMATE_MONTHS.map((m) => m.avgHighC))
const maxSun = Math.max(...MALAGA_CLIMATE_MONTHS.map((m) => m.sunshineHours))

export function MalagaWeatherChart({
  className,
  id = 'best-time-to-go'
}: {
  readonly className?: string
  readonly id?: string
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cx('border-t border-chrome-200/80 bg-cream/60 py-14 sm:py-16', className)}
    >
      <div className="mx-auto max-w-[960px] px-5 sm:px-8">
        <p className="font-ge text-[0.68rem] font-extrabold uppercase tracking-[0.16em] text-brand-700">
          Best time to go
        </p>
        <h2
          id={`${id}-heading`}
          className="mt-2 font-ge text-[1.45rem] font-extrabold leading-tight text-gs-dark sm:text-[1.7rem]"
        >
          Costa del Sol weather, month by month
        </h2>
        <p className="mt-3 max-w-[40rem] font-ge text-base leading-7 text-ge-gray600">
          Climate averages for Málaga Airport — useful when an Irish society is choosing spring, autumn, or a
          quieter winter week.
        </p>

        <div className="mt-8 overflow-x-auto">
          <table className="w-full min-w-[640px] border-collapse text-left font-ge">
            <caption className="sr-only">
              Málaga Airport monthly average high temperature, sunshine hours, and rainy days
            </caption>
            <thead>
              <tr className="border-b border-gs-dark/10 text-[0.7rem] font-extrabold uppercase tracking-[0.12em] text-ge-gray500">
                <th scope="col" className="py-3 pr-3 font-extrabold">
                  Month
                </th>
                <th scope="col" className="py-3 pr-3 font-extrabold">
                  Avg high
                </th>
                <th scope="col" className="py-3 pr-3 font-extrabold">
                  Sunshine
                </th>
                <th scope="col" className="py-3 font-extrabold">
                  Rainy days
                </th>
              </tr>
            </thead>
            <tbody>
              {MALAGA_CLIMATE_MONTHS.map((row) => (
                <tr key={row.month} className="border-b border-gs-dark/6">
                  <th scope="row" className="py-3.5 pr-3 text-sm font-bold text-gs-dark">
                    {row.month}
                  </th>
                  <td className="py-3.5 pr-3 align-middle">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 rounded-full bg-gs-green"
                        style={{ width: `${(row.avgHighC / maxHigh) * 72}px` }}
                        aria-hidden
                      />
                      <span className="text-sm text-gs-dark">{row.avgHighC.toFixed(1)} °C</span>
                    </div>
                  </td>
                  <td className="py-3.5 pr-3 align-middle">
                    <div className="flex items-center gap-2">
                      <span
                        className="inline-block h-2 rounded-full bg-brand-500/80"
                        style={{ width: `${(row.sunshineHours / maxSun) * 72}px` }}
                        aria-hidden
                      />
                      <span className="text-sm text-gs-dark">{row.sunshineHours} h</span>
                    </div>
                  </td>
                  <td className="py-3.5 text-sm text-gs-dark">{row.rainyDays.toFixed(1)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <p className="mt-5 max-w-[44rem] font-ge text-sm leading-6 text-ge-gray500">
          Source: {MALAGA_CLIMATE_SOURCE.agency}, {MALAGA_CLIMATE_SOURCE.station}, period{' '}
          {MALAGA_CLIMATE_SOURCE.period}. Rainy days are days with precipitation ≥ 1 mm.{' '}
          <a
            href={MALAGA_CLIMATE_SOURCE.url}
            className="underline decoration-brand-500/40 underline-offset-2 hover:text-gs-green"
            rel="noreferrer"
            target="_blank"
          >
            View AEMET normals
          </a>
          .
        </p>
      </div>
    </section>
  )
}
