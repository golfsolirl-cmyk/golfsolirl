const PORTAL_TRANSFER_PATH = '/dashboard#request-transfer'
const LOGIN_WITH_RETURN = `/portal?next=${encodeURIComponent(PORTAL_TRANSFER_PATH)}`

/**
 * Subtle CTA under the transport enquire form for customers who already have a booking.
 */
export function AlreadyBookedPortalTransferLink(props: { readonly loggedIn: boolean }) {
  const href = props.loggedIn ? PORTAL_TRANSFER_PATH : LOGIN_WITH_RETURN
  return (
    <p className="mt-8 text-center font-ge text-sm leading-relaxed text-forest-700 sm:text-[0.95rem]">
      Already booked?{' '}
      <a
        className="font-semibold text-gs-green underline decoration-gs-green/35 underline-offset-4 transition hover:decoration-gs-green"
        href={href}
      >
        Request a transfer in your portal
      </a>
    </p>
  )
}
