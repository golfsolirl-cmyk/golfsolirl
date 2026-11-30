import { CreditCard, FileText, Home, Car, Inbox, LayoutDashboard, MapPin, MessageCircle, Users, type LucideIcon } from 'lucide-react'
import type { ClientPortalNavId, ClientPortalSectionId } from '../components/client-sidebar'
import type { AdminPortalSectionId } from '../components/admin-sidebar'
import type { PortalBottomNavItem } from '../components/portal-bottom-nav'

/** Same destinations as the desktop sidebar — short labels so six tabs fit at 360px. */
export const CLIENT_MOBILE_TAB_ITEMS: readonly PortalBottomNavItem<ClientPortalNavId>[] = [
  { id: 'home', label: 'Home', icon: Home },
  { id: 'trip', label: 'Plan', icon: MapPin },
  { id: 'transfers', label: 'Transfers', icon: Car },
  { id: 'payments', label: 'Pay', icon: CreditCard },
  { id: 'messages', label: 'Inbox', icon: MessageCircle },
  { id: 'documents', label: 'Docs', icon: FileText }
] as const

export const ADMIN_MOBILE_TAB_ITEMS: readonly PortalBottomNavItem<AdminPortalSectionId>[] = [
  { id: 'customers', label: 'Customers', icon: Users },
  { id: 'forms', label: 'Quotes', icon: Inbox },
  { id: 'desk', label: 'Pay', icon: LayoutDashboard },
  { id: 'transfers', label: 'Trips', icon: Car }
] as const

/** Folded into Messages / Planner — not separate mobile tabs. */
export const CLIENT_MORE_SECTIONS: readonly ClientPortalSectionId[] = []

export const ADMIN_MORE_SECTIONS: readonly AdminPortalSectionId[] = [
  'scan',
  'mail',
  'clientDocs',
  'testimonials',
  'packages',
  'proposals',
  'portal',
  'emails',
  'drivers'
]

export type PortalMobileTabItem<T extends string> = PortalBottomNavItem<T> & { readonly icon: LucideIcon }
