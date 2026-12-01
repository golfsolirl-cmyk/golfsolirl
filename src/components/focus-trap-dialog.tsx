import { useEffect, useRef, type ReactNode } from 'react'
import { createPortal } from 'react-dom'

interface FocusTrapDialogProps {
  readonly active: boolean
  readonly children: ReactNode
  readonly className?: string
  readonly labelledBy?: string
  readonly onClose: () => void
  readonly role?: 'dialog' | 'alertdialog'
}

/**
 * Accessible modal shell. Portals to document.body so `position: fixed` is never
 * trapped by dashboard overflow/transform ancestors.
 *
 * Callers pass `className` for the dialog panel (admin build detail, photo
 * lightboxes) or for a full-screen sheet (`fixed inset-0` on How to pay and
 * client desk modals). The portaled root is always the backdrop. Putting panel
 * classes on the portaled root left those panels `position: relative` under a
 * separate full-screen overlay, with body scroll locked, so the panel could
 * not be seen or used.
 */
export function FocusTrapDialog({
  active,
  children,
  className,
  labelledBy,
  onClose,
  role = 'dialog'
}: FocusTrapDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!active) return

    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    const panel = panelRef.current
    if (!panel) {
      return () => {
        document.body.style.overflow = previousOverflow
      }
    }

    const focusable = () =>
      Array.from(
        panel.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea, input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter((el) => !el.hasAttribute('disabled') && el.getClientRects().length > 0)

    const first = focusable()[0]
    first?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }

      if (event.key !== 'Tab') return

      const items = focusable()
      if (items.length === 0) return

      const firstEl = items[0]
      const lastEl = items[items.length - 1]

      if (event.shiftKey && document.activeElement === firstEl) {
        event.preventDefault()
        lastEl.focus()
      } else if (!event.shiftKey && document.activeElement === lastEl) {
        event.preventDefault()
        firstEl.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.body.style.overflow = previousOverflow
    }
  }, [active, onClose])

  if (!active || typeof document === 'undefined') {
    return null
  }

  return createPortal(
    <div
      className="gsol-modal-overlay fixed inset-0 z-[120] overflow-y-auto"
      data-gsol-modal-shell=""
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div
        className="flex min-h-full items-end justify-center p-4 sm:items-center sm:p-6"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <div
          aria-labelledby={labelledBy}
          aria-modal="true"
          className={className}
          ref={panelRef}
          role={role}
        >
          {children}
        </div>
      </div>
    </div>,
    document.body
  )
}
