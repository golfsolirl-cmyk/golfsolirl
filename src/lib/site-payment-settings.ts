export type SiteBankPaymentSettings = {
  readonly accountName: string
  readonly bankName: string
  readonly iban: string
  readonly ibanDisplay: string
  readonly bic: string
}

export type SitePaymentSettingsResponse = {
  ok?: boolean
  configured?: boolean
  settings?: SiteBankPaymentSettings | null
  message?: string
}

/** DEV fixture bank details so /dev/client-dashboard-fixture always renders the How-to-pay card. */
export const DEV_FIXTURE_SITE_PAYMENT_SETTINGS: SiteBankPaymentSettings = {
  accountName: 'Gregory Mc Donald',
  bankName: 'Monzo Bank',
  iban: 'IE07MONZ91004078972387',
  ibanDisplay: 'IE07 MONZ 9100 4078 9723 87',
  bic: 'MONZIE22'
}

export async function fetchSitePaymentSettings(accessToken: string | null): Promise<SiteBankPaymentSettings | null> {
  if (!accessToken) {
    return null
  }
  // Local fixture token cannot call Supabase Auth — return seeded Monzo details for contrast / layout QA.
  if (import.meta.env.DEV && accessToken === 'dev-fixture-access-token') {
    return DEV_FIXTURE_SITE_PAYMENT_SETTINGS
  }
  const res = await fetch('/api/site-payment-settings', {
    method: 'GET',
    headers: { Authorization: `Bearer ${accessToken}` }
  })
  const data = (await res.json().catch(() => ({}))) as SitePaymentSettingsResponse
  if (!res.ok) {
    return null
  }
  const settings = data.settings
  if (!settings?.iban?.trim() || !settings.accountName?.trim()) {
    return null
  }
  return settings
}