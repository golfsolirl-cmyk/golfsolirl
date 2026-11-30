import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { fetchBlockedEmails } from '../../lib/admin-customer-lookup-api'

type Ctx = {
  readonly blocked: ReadonlySet<string>
  readonly ready: boolean
  readonly reload: () => Promise<void>
  readonly isBlocked: (email: string | null | undefined) => boolean
}

const AdminBlockedEmailsContext = createContext<Ctx | null>(null)

export function AdminBlockedEmailsProvider({ children }: { readonly children: ReactNode }) {
  const [blocked, setBlocked] = useState<Set<string>>(new Set())
  const [ready, setReady] = useState(false)

  const reload = useCallback(async () => {
    try {
      const blocks = await fetchBlockedEmails()
      setBlocked(new Set(blocks.map((b) => b.email.trim().toLowerCase()).filter(Boolean)))
    } catch {
      /* keep previous set */
    } finally {
      setReady(true)
    }
  }, [])

  useEffect(() => {
    void reload()
  }, [reload])

  const value = useMemo<Ctx>(
    () => ({
      blocked,
      ready,
      reload,
      isBlocked: (email) => {
        const e = typeof email === 'string' ? email.trim().toLowerCase() : ''
        return Boolean(e && blocked.has(e))
      }
    }),
    [blocked, ready, reload]
  )

  return <AdminBlockedEmailsContext.Provider value={value}>{children}</AdminBlockedEmailsContext.Provider>
}

export function useAdminBlockedEmails() {
  const ctx = useContext(AdminBlockedEmailsContext)
  if (!ctx) {
    return {
      blocked: new Set<string>(),
      ready: false,
      reload: async () => undefined,
      isBlocked: () => false
    }
  }
  return ctx
}
