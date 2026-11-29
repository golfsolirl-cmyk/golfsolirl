import { MeetAndGreetIrishDrivers } from '../../components/meet-and-greet-irish-drivers'
import { PlanSmarterStrip } from '../../components/creative/plan-smarter-strip'
import { WhatsAppBanner } from '../../components/whatsapp/WhatsAppBanner'
import { GeFooter } from './sections/ge-footer'
import { GeHomeBundlesTeaser } from './sections/home-bundles-teaser'
import { GeHomeCustomerTripsGallery } from './sections/home-customer-trips-gallery'
import { GeHomeEnquiry } from './sections/home-enquiry'
import { GeHomeEuNordicWelcome } from './sections/home-eu-nordic-welcome'
import { GeHomeMalagaTransfers } from './sections/home-malaga-transfers'
import { GeHomeWhatWeDo } from './sections/home-what-we-do'

/**
 * Homepage fold — European welcome, Meet & Greet by Irish Drivers,
 * bundles, past-customer trip gallery, thin services strip, then quote form + trip itinerary planner.
 * WhatsApp lives in the TOW-style banner above the footer (no floating popup).
 * Forms area (#enquire / #malaga-transfers) is intentionally untouched.
 * At most one compact “Plan smarter” teaser — no long new homepage stacks.
 */
export default function HomeBelowTheFold() {
  return (
    <>
      <GeHomeEuNordicWelcome />
      <MeetAndGreetIrishDrivers
        variant="home"
        ctaHref="/services/transport#meet-and-greet"
        ctaLabel="See airport transfers"
      />
      <GeHomeBundlesTeaser />
      <GeHomeWhatWeDo />
      <PlanSmarterStrip />
      <GeHomeCustomerTripsGallery />
      <GeHomeEnquiry />
      <GeHomeMalagaTransfers />
      <WhatsAppBanner sourcePage="/" />
      <GeFooter />
    </>
  )
}
