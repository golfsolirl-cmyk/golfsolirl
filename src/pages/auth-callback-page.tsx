import type { Session } from '@supabase/supabase-js'
import { useEffect } from 'react'
import { isAllowedAdminLoginEmail } from '../lib/admin-login-email'
import { AUTH_NEXT_STORAGE_KEY, isSafeInternalPath } from '../lib/internal-redirect'
import { fetchPortalDashboardBootstrap } from '../lib/portal-dashboard-bootstrap'
import { getSupabaseBrowserClient } from '../lib/supabase-client'

const emailOtpTypes = ['signup', 'invite', 'magiclink', 'recovery', 'email_change', 'email'] as const

const isEmailOtpType = (value: string): value is (typeof emailOtpTypes)[number] =>
  (emailOtpTypes as readonly string[]).includes(value)

const parseHashParams = (): Record<string, string> => {
  const raw = window.location.hash.replace(/^#/, '')
  if (!raw) {
    return {}
  }

  return Object.fromEntries(new URLSearchParams(raw))
}

/**
 * Prefer ?next= / sessionStorage, then route the operator inbox to admin.
 * Explicit `/dashboard` (or `/dashboard?…`) is kept so admins can open the client desk when requested.
 */
const resolvePostLoginPath = (search: URLSearchParams, sessionEmail?: string | null): string => {
  const fromQuery = (search.get('next') ?? '').trim()
  let fromStorage = ''
  try {
    fromStorage = (sessionStorage.getItem(AUTH_NEXT_STORAGE_KEY) ?? '').trim()
    sessionStorage.removeItem(AUTH_NEXT_STORAGE_KEY)
  } catch {
    /* private mode */
  }

  const candidate = fromQuery || fromStorage
  if (candidate && isSafeInternalPath(candidate)) {
    return candidate
  }

  if (isAllowedAdminLoginEmail(sessionEmail ?? '')) {
    return '/admin'
  }

  return '/dashboard'
}

/** Copy enquiry name/phone onto the profile before the dashboard renders (magic-link after form submit). */
const syncPortalProfileAfterLogin = async (session: Session) => {
  try {
    await fetch('/api/sync-portal-profile', {
      method: 'POST',
      headers: { Authorization: `Bearer ${session.access_token}` }
    })
  } catch {
    /* offline or API unavailable */
  }
}

/**
 * Completes magic-link / OAuth exchange then redirects.
 * Intentionally renders nothing — no interstitial “Signing you in” card.
 * Cache-Control for this path stays in vercel.json; deploy-id busting is unchanged in main.tsx.
 */
export function AuthCallbackPage() {
  useEffect(() => {
    const supabase = getSupabaseBrowserClient()

    if (!supabase) {
      window.location.replace('/portal?error=config')
      return
    }

    let cancelled = false

    const search = new URLSearchParams(window.location.search)
    const oauthError = search.get('error')
    const oauthDescription = search.get('error_description')

    if (oauthError) {
      const hint = oauthDescription ? `&hint=${encodeURIComponent(oauthDescription)}` : ''
      window.location.replace(`/portal?error=auth${hint}`)
      return
    }

    const replaceIfActive = (path: string) => {
      if (!cancelled) {
        window.location.replace(path)
      }
    }

    const redirectAfterSession = async (session: Session) => {
      await syncPortalProfileAfterLogin(session)
      try {
        await fetchPortalDashboardBootstrap(session.access_token)
      } catch {
        /* cache optional — dashboard falls back to client queries */
      }
      const path = resolvePostLoginPath(search, session.user.email)
      replaceIfActive(path)
    }

    const finish = async () => {
      const readSession = async () => (await supabase.auth.getSession()).data.session

      let session = await readSession()
      if (cancelled) {
        return
      }

      if (session) {
        await redirectAfterSession(session)
        return
      }

      const code = search.get('code')
      if (code) {
        const { error: exchangeError } = await supabase.auth.exchangeCodeForSession(code)
        if (exchangeError) {
          console.error('[auth-callback] exchangeCodeForSession:', exchangeError.message)
        }
        if (cancelled) {
          return
        }
        session = await readSession()
        if (session) {
          await redirectAfterSession(session)
          return
        }
      }

      const tokenHash = search.get('token_hash')
      const typeParam = search.get('type')
      if (tokenHash && typeParam && isEmailOtpType(typeParam)) {
        const { error: verifyError } = await supabase.auth.verifyOtp({
          token_hash: tokenHash,
          type: typeParam
        })
        if (verifyError) {
          console.error('[auth-callback] verifyOtp:', verifyError.message)
        }
        if (cancelled) {
          return
        }
        session = await readSession()
        if (session) {
          await redirectAfterSession(session)
          return
        }
      }

      const hashParams = parseHashParams()
      const accessToken = hashParams.access_token
      const refreshToken = hashParams.refresh_token
      if (accessToken && refreshToken) {
        const { error: setError } = await supabase.auth.setSession({
          access_token: accessToken,
          refresh_token: refreshToken
        })
        if (setError) {
          console.error('[auth-callback] setSession:', setError.message)
        }
        if (cancelled) {
          return
        }
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`)
        session = await readSession()
        if (session) {
          await redirectAfterSession(session)
          return
        }
      }

      await new Promise((r) => setTimeout(r, 500))
      if (cancelled) {
        return
      }
      session = await readSession()
      if (session) {
        await redirectAfterSession(session)
        return
      }

      replaceIfActive('/portal?error=no_session')
    }

    void finish()

    return () => {
      cancelled = true
    }
  }, [])

  // Invisible redirect step — blank white page, no loading card or identity bar.
  return (
    <div
      aria-busy="true"
      aria-live="polite"
      className="min-h-screen bg-white"
      data-auth-callback="silent"
    />
  )
}
