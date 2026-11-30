import { useCallback, useEffect, useState } from 'react'
import { PriceAcceptCard } from './price-accept-card'
import type { PriceOfferAcceptCardOffer } from '../lib/price-offer'
import { useAuth } from '../providers/auth-provider'
import {
  createClientDashboardDevFixturePriceOffers,
  isClientDashboardDevFixtureActive
} from '../dev/client-dashboard-dev-fixture'

export function PortalPriceOffersSection() {
  const { session } = useAuth()
  const token = session?.access_token ?? null
  const [offers, setOffers] = useState<PriceOfferAcceptCardOffer[]>([])
  const [loading, setLoading] = useState(true)
  const [tableMissing, setTableMissing] = useState(false)

  const load = useCallback(async () => {
    if (import.meta.env.DEV && isClientDashboardDevFixtureActive()) {
      setTableMissing(false)
      setOffers(createClientDashboardDevFixturePriceOffers())
      setLoading(false)
      return
    }
    if (!token) {
      setLoading(false)
      setOffers([])
      return
    }
    setLoading(true)
    try {
      const res = await fetch('/api/price-offer', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`
        },
        body: JSON.stringify({ action: 'list_mine' })
      })
      const data = (await res.json().catch(() => ({}))) as {
        offers?: PriceOfferAcceptCardOffer[]
        tableMissing?: boolean
        code?: string
        message?: string
      }
      if (data.tableMissing || data.code === 'TABLE_MISSING') {
        setTableMissing(true)
        setOffers([])
        return
      }
      setTableMissing(false)
      if (res.ok && Array.isArray(data.offers)) {
        setOffers(data.offers)
      } else {
        setOffers([])
      }
    } catch {
      setOffers([])
    } finally {
      setLoading(false)
    }
  }, [token])

  useEffect(() => {
    void load()
  }, [load])

  if (tableMissing) {
    return (
      <section
        className="scroll-mt-28 rounded-[1.75rem] border border-forest-100 bg-white p-5 shadow-soft sm:p-6"
        id="price-offers"
      >
        <h2 className="font-ge text-xl font-extrabold text-forest-950">Prices &amp; payments</h2>
        <p className="mt-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 font-ge text-sm text-amber-950">
          Prices from the desk will appear here once setup is complete. If you are staff, apply migration{' '}
          <code className="font-mono text-xs">20261130140000_portal_price_offers.sql</code>.
        </p>
      </section>
    )
  }

  if (!loading && offers.length === 0) {
    return null
  }

  return (
    <section
      className="scroll-mt-28 rounded-[1.75rem] border border-forest-100 bg-white p-5 shadow-soft sm:p-6"
      id="price-offers"
    >
      <p className="font-ge text-xs font-extrabold uppercase tracking-[0.18em] text-gs-green">Your trip</p>
      <h2 className="mt-1 font-ge text-xl font-extrabold text-forest-950">Prices &amp; payments</h2>
      <p className="mt-2 font-ge text-sm text-forest-700">
        Accept a price when you are happy with it, then pay by bank transfer using the reference we send you.
      </p>

      {loading ? <p className="mt-4 font-ge text-sm text-forest-600">Loading…</p> : null}

      <ul className="mt-4 space-y-3">
        {offers.map((offer) => (
          <li key={offer.id}>
            <PriceAcceptCard accessToken={token} offer={offer} onChanged={load} />
          </li>
        ))}
      </ul>
    </section>
  )
}