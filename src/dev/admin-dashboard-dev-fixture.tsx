/**
 * DEV-only admin chrome fixture for layout screenshots (no live API).
 * Route: `/dev/admin-dashboard-fixture`
 */
import { useState } from 'react'
import { DashboardLayout } from '../components/dashboard-layout'
import {
  AdminPortalSection,
  AdminPortalShell
} from '../components/admin-portal-shell'
import { AdminOperationsHubHero } from '../components/admin-operations-hub-hero'
import { AdminOperationsSectionShell } from '../components/admin-operations-section-shell'
import { TripTrackerPanel } from '../components/tow-admin/trip-tracker-panel'
import { defaultTripTracker, type TripStepStatus } from '../lib/tow-admin-constants'
import type { AdminPortalSectionId } from '../components/admin-sidebar'

const FIXTURE_SECTION_IDS: readonly AdminPortalSectionId[] = [
  'customers',
  'forms',
  'desk',
  'mail',
  'transfers',
  'packages',
  'drivers',
  'scan',
  'proposals',
  'clientDocs',
  'emails',
  'portal',
  'testimonials'
]

function readAdminFixtureSection(): AdminPortalSectionId {
  if (typeof window === 'undefined') return 'forms'
  const raw = new URLSearchParams(window.location.search).get('gsol_section')?.trim()
  if (raw && (FIXTURE_SECTION_IDS as readonly string[]).includes(raw)) {
    return raw as AdminPortalSectionId
  }
  return 'forms'
}

/**
 * Lightweight signed-in-looking admin shell for visual QA next to the client desk.
 * Does not call Supabase; safe for local Playwright captures only.
 */
export function AdminDashboardDevFixturePage() {
  const [activeSection, setActiveSection] = useState<AdminPortalSectionId>(() => readAdminFixtureSection())
  const [emailOnStep, setEmailOnStep] = useState(true)
  const [tripTracker, setTripTracker] = useState<Record<string, TripStepStatus>>(() => defaultTripTracker())

  return (
    <DashboardLayout
      kicker="Admin"
      subtitle="Start with New quotes. Price the trip, then the guest can pay from their dashboard."
      title="Hello, Greg"
      variant="admin"
    >
      <AdminPortalShell
        activeSection={activeSection}
        onSectionChange={setActiveSection}
        packagesNeedsReviewCount={2}
      >
        <AdminOperationsHubHero activeSection={activeSection} adminFirstName="Greg" />

        <AdminPortalSection activeSection={activeSection} section="forms">
          <AdminOperationsSectionShell
            description="Fixture cards for layout screenshots — not live enquiries."
            id="admin-hub-forms"
            kicker="New quotes"
            title="Website forms"
          >
            <ul className="space-y-3">
              {['Murphy party · 8 golfers', "O'Brien weekend · Malaga arrivals", 'Society trip · 3 nights'].map((label) => (
                <li
                  className="rounded-2xl border border-forest-100 bg-white px-4 py-3 text-base font-semibold text-forest-950 shadow-sm"
                  key={label}
                >
                  {label}
                  <p className="mt-1 text-sm font-normal text-forest-700">Waiting for a price</p>
                </li>
              ))}
            </ul>
          </AdminOperationsSectionShell>
        </AdminPortalSection>

        <AdminPortalSection activeSection={activeSection} section="customers">
          <AdminOperationsSectionShell
            description="Find a guest, then open quotes and payments. Trip tracker statuses below are a layout fixture."
            id="admin-hub-customers"
            kicker="Customers"
            title="Customer lookup"
          >
            <p className="mb-4 text-base text-forest-800">Fixture view — search and queues appear here in production.</p>
            <div data-testid="admin-trip-tracker-fixture">
              <TripTrackerPanel
                tripTracker={tripTracker}
                emailOnStepChange={emailOnStep}
                emailLog={[]}
                onToggleEmail={setEmailOnStep}
                onStepChange={(stepId, status) => {
                  setTripTracker((prev) => ({ ...prev, [stepId]: status }))
                }}
              />
            </div>
          </AdminOperationsSectionShell>
        </AdminPortalSection>

        <AdminPortalSection activeSection={activeSection} section="desk">
          <AdminOperationsSectionShell
            description="Money in and guest messages."
            id="admin-hub-payments"
            kicker="Pay & replies"
            title="Desk"
          >
            <p className="text-base text-forest-800">Fixture view — payments and replies appear here in production.</p>
          </AdminOperationsSectionShell>
        </AdminPortalSection>

        {(
          [
            ['mail', 'Email inbox', 'admin-hub-mail'],
            ['transfers', 'Transfers', 'admin-transfer-pipeline'],
            ['packages', 'Trip prices', 'admin-hub-packages'],
            ['drivers', 'Driver diary', 'admin-hub-drivers'],
            ['scan', 'Check a pass', 'admin-hub-scan'],
            ['proposals', 'Send a PDF', 'admin-hub-publish'],
            ['clientDocs', 'Letters', 'admin-hub-letters'],
            ['emails', 'Trip emails', 'admin-hub-emails'],
            ['portal', 'Guest logins', 'admin-hub-portal'],
            ['testimonials', 'Reviews', 'admin-hub-reviews']
          ] as const
        ).map(([id, title, anchor]) => (
          <AdminPortalSection activeSection={activeSection} key={id} section={id}>
            <AdminOperationsSectionShell description="Fixture section for layout screenshots." id={anchor} title={title}>
              <p className="text-base text-forest-800">Placeholder content — live tools load on the real admin dashboard.</p>
            </AdminOperationsSectionShell>
          </AdminPortalSection>
        ))}
      </AdminPortalShell>
    </DashboardLayout>
  )
}
