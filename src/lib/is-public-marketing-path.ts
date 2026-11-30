/** Public marketing pages — hide floating chrome on portals, auth, and ops. */
export function isPublicMarketingPath(pathname: string): boolean {
  const path = pathname.replace(/\/+$/, '') || '/'
  if (
    path.startsWith('/dashboard') ||
    path.startsWith('/admin') ||
    path.startsWith('/driver') ||
    path.startsWith('/portal') ||
    path.startsWith('/documents') ||
    path.startsWith('/auth') ||
    path.startsWith('/login') ||
    path.startsWith('/logged-out') ||
    path.startsWith('/packages-admin') ||
    path.startsWith('/package-admin') ||
    path.startsWith('/pay') ||
    path.startsWith('/rate-trip') ||
    path.startsWith('/quote-reply') ||
    path.startsWith('/dev/')
  ) {
    return false
  }
  return true
}
