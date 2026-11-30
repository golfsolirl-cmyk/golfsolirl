import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { stripHidethisPlugin } from './vite/strip-hidethis-plugin'
import { handleEnquirySubmission, handleTermsEmailRequest } from './server/enquiry-service.mjs'
import { handleMagicLinkRequest } from './server/magic-link-service.mjs'
import { handleSyncPortalProfile } from './server/sync-portal-profile-service.mjs'
import { handleProfileMe } from './server/profile-me-service.mjs'
import { handlePortalContactSetup } from './server/portal-contact-setup-service.mjs'
import { handlePortalDashboardBootstrap } from './server/portal-dashboard-bootstrap-service.mjs'
import { handlePortalForgotReference } from './server/portal-forgot-reference-service.mjs'
import { handlePortalReportPaid } from './server/portal-report-paid-service.mjs'
import { handlePortalTripWorkspaceSave } from './server/portal-trip-workspace-save-service.mjs'
import { handleSendClientPortalEmail } from './server/client-portal-email-service.mjs'
import { handleSendWebsiteQuoteEmail } from './server/website-quote-email.mjs'
import { handleSyncWebsiteQuotePortalPayment } from './server/sync-website-quote-portal-payment.mjs'
import { createProposalFilename, createProposalPdf } from './server/proposal-service.mjs'
import { handleSendClientDocument } from './server/send-client-document-service.mjs'
import {
  handleSendHotelReservationBrief,
  handleSendWorkspaceProposalToClient
} from './server/admin-workspace-email-service.mjs'
import { handleSendProposalToClient } from './server/send-proposal-client-service.mjs'
import { handleAdminPortalClient } from './server/admin-portal-client-service.mjs'
import { handlePortalInterestTicketReply } from './server/portal-interest-ticket-reply-service.mjs'
import { handleTransferBookingNotify } from './server/transfer-booking-notify-service.mjs'
import {
  handleTransferBookingNoDriverSweep,
  handleTransferRejectNoDriver
} from './server/transfer-booking-no-driver-service.mjs'
import { handleTransferRebook } from './server/transfer-unpaid-cancel-service.mjs'
import { handleTransferBalanceReminderSweep, handleTransferPaymentAdmin } from './server/transfer-payment-service.mjs'
import { handleSitePaymentSettings } from './server/site-payment-settings-service.mjs'
import { handleEnquiryPaymentAdmin } from './server/enquiry-payment-service.mjs'
import { handleEnquiryTransferUpsellEmail } from './server/enquiry-transfer-upsell-email.mjs'
import { handleTransferDriverAssign } from './server/transfer-driver-assign-service.mjs'
import { handleAdminRevenueStats } from './server/admin-revenue-stats-service.mjs'
import { handlePackageBuildAdminPublish } from './server/package-build-admin-publish-service.mjs'
import { handleTransferRefund } from './server/transfer-refund-service.mjs'
import { handleTransferStripeCheckout } from './server/transfer-checkout-service.mjs'
import { handleTransferCheckoutSync } from './server/transfer-checkout-sync-service.mjs'
import { handlePortalInvoiceSend } from './server/portal-invoice-send-service.mjs'
import { handlePortalDocumentView } from './server/portal-document-view-service.mjs'
import {
  handleEnquiryContactVerifyCheck,
  handleEnquiryContactVerifySend
} from './server/enquiry-contact-verify-service.mjs'
import { handleEnquiryAdminMessage, handleEnquiryAdminQuote } from './server/enquiry-admin-quote-service.mjs'
import { handleAdminSendDocument } from './server/admin-send-document-service.mjs'
import { handleClientEnquiryDocument } from './server/client-enquiry-document-service.mjs'
import {
  handleClientEnquiryDocumentDocx,
  handleClientEnquiryDocumentEmail,
  handleClientEnquiryDocumentPdf
} from './server/client-enquiry-document-email.mjs'
import { handleAdminMail, handleGmailOauthCallback } from './server/admin-mail-service.mjs'
import { handleDeskCustomers, handleDeskQuoteDecision } from './server/desk-quote-service.mjs'
import { handleExtraTransferRequest } from './server/extra-transfer-request-service.mjs'
import { handlePriceOffer, handlePriceOfferSweep } from './server/price-offer-service.mjs'
import { handleAdminCustomerLookup } from './server/admin-customer-lookup-service.mjs'
import { handleNewsletterSubscribe } from './server/newsletter-subscribe-service.mjs'
import { handleWeatherRequest } from './server/weather-service.mjs'
import { handleStripeWebhook } from './server/stripe-webhook-service.mjs'
import { readIncomingMessageBodyBuffer } from './server/vercel-read-body.mjs'
import { handlePortalLinkIssue, handlePortalLinkVerify } from './server/portal-link-context-service.mjs'
import { guardHomepageClientPdfRequest, guardProposalPdfRequest } from './server/pdf-route-guards.mjs'

const readRequestBody = (request: NodeJS.ReadableStream) =>
  new Promise<string>((resolve, reject) => {
    let body = ''

    request.on('data', (chunk) => {
      body += chunk.toString()
    })

    request.on('end', () => {
      resolve(body)
    })

    request.on('error', reject)
  })

const getClientIp = (request: import('http').IncomingMessage) => {
  const forwarded = request.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim() !== '') {
    return forwarded.split(',')[0]?.trim() ?? ''
  }

  return request.socket?.remoteAddress ?? 'unknown'
}

const devEnquiryApiPlugin = (serverEnv: Record<string, string>) => ({
  name: 'dev-enquiry-api',
  configureServer(server: import('vite').ViteDevServer) {
    server.middlewares.use('/api/enquiry', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleEnquirySubmission(
          payload,
          {
            ...process.env,
            ...serverEnv
          },
          { clientIp: getClientIp(request) }
        )

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to send enquiry right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        const code =
          error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
            ? error.code
            : undefined
        response.end(JSON.stringify(code ? { message, code } : { message }))
      }
    })

    server.middlewares.use('/api/terms-email', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleTermsEmailRequest(payload, {
          ...process.env,
          ...serverEnv
        })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to send terms email right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/email-preview-html', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const host = (request.headers.host || 'localhost:5173').toString().split(',')[0]?.trim() || 'localhost:5173'
        const url = new URL(request.url || '/', `http://${host}`)
        const t = url.searchParams.get('t')?.trim() || 'enquiry-customer'
        const origin = `http://${host}`
        const { getFormEmailPreviewHtml } = await import('./server/form-email-browser-preview.mjs')
        const html = getFormEmailPreviewHtml(t, origin)
        response.statusCode = 200
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.setHeader('Cache-Control', 'no-store')
        response.end(html)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Bad request'
        response.statusCode = 400
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/gmail-oauth-callback', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const host = (request.headers.host || 'localhost:5173').toString().split(',')[0]?.trim() || 'localhost:5173'
        const url = new URL(request.url || '/', `http://${host}`)
        const outcome = await handleGmailOauthCallback(
          {
            code: url.searchParams.get('code')?.trim() || '',
            state: url.searchParams.get('state')?.trim() || '',
            error: url.searchParams.get('error')?.trim() || '',
            cookieHeader: typeof request.headers.cookie === 'string' ? request.headers.cookie : ''
          },
          { ...process.env, ...serverEnv }
        )
        if (outcome.setCookie) {
          response.setHeader('Set-Cookie', outcome.setCookie)
        }
        response.statusCode = 302
        response.setHeader('Location', outcome.redirectTo)
        response.end()
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Gmail connection failed.'
        response.statusCode = 400
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/sample-branded-document-html', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const { getBrandedSampleDocumentPreviewHtml } = await import('./server/branded-sample-document-html.mjs')
        const html = getBrandedSampleDocumentPreviewHtml()
        response.statusCode = 200
        response.setHeader('Content-Type', 'text/html; charset=utf-8')
        response.setHeader('Cache-Control', 'no-store')
        response.end(html)
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Bad request'
        response.statusCode = 400
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/sync-portal-profile', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const authHeader = request.headers.authorization ?? ''
        const result = await handleSyncPortalProfile({ ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to sync profile right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/profile-me', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const authHeader = request.headers.authorization ?? ''
        const result = await handleProfileMe({ ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to load profile right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-contact-setup', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = request.headers.authorization ?? ''
        const result = await handlePortalContactSetup(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to save contact details right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-dashboard-bootstrap', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const authHeader = request.headers.authorization ?? ''
        const result = await handlePortalDashboardBootstrap(
          { ...process.env, ...serverEnv },
          { authHeader }
        )

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to load trip desk right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-forgot-reference', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const forwarded = request.headers['x-forwarded-for']
        const clientIp =
          typeof forwarded === 'string' && forwarded.trim()
            ? forwarded.split(',')[0]?.trim() ?? 'unknown'
            : request.socket?.remoteAddress ?? 'unknown'
        const result = await handlePortalForgotReference(payload, { ...process.env, ...serverEnv }, { clientIp })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "If that email matches a booking, we've sent your reference number."
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message, ok: true }))
      }
    })

    server.middlewares.use('/api/portal-report-paid', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = request.headers.authorization ?? ''
        const result = await handlePortalReportPaid(payload, { ...process.env, ...serverEnv }, { authHeader })
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof (error as { statusCode?: unknown }).statusCode === 'number'
            ? (error as { statusCode: number }).statusCode
            : 500
        const message = error instanceof Error ? error.message : 'Could not notify the desk.'
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-trip-workspace-save', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = request.headers.authorization ?? ''
        const result = await handlePortalTripWorkspaceSave(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to save trip preferences right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/auth/magic-link', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleMagicLinkRequest(payload, { ...process.env, ...serverEnv }, {
          clientIp: getClientIp(request)
        })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to send sign-in email right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/proposal-pdf', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        await guardProposalPdfRequest(request, { ...process.env, ...serverEnv }, getClientIp)
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const { pdfBytes, proposal } = await createProposalPdf(payload)
        const filename = createProposalFilename(proposal.proposalId)

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/pdf')
        response.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
        response.end(Buffer.from(pdfBytes))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to generate proposal PDF right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/pdf-runtime-smoke', async (_request, response) => {
      try {
        const { handlePdfRuntimeSmoke } = await import('./server/pdf-runtime-smoke-service.mjs')
        const result = await handlePdfRuntimeSmoke({ ...process.env, ...serverEnv })
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        response.statusCode = 500
        response.setHeader('Content-Type', 'application/json')
        response.end(
          JSON.stringify({
            ok: false,
            message: error instanceof Error ? error.message : 'PDF runtime smoke failed.'
          })
        )
      }
    })

    server.middlewares.use('/api/homepage-client-pdf', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        await guardHomepageClientPdfRequest(request, { ...process.env, ...serverEnv }, getClientIp)
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const { buildHomepageBrandedClientPdfBytes } = await import('./server/homepage-branded-client-pdf.mjs')
        const pdfBytes = await buildHomepageBrandedClientPdfBytes(payload)
        const ref =
          typeof payload.enquiryRef === 'string' && payload.enquiryRef.trim()
            ? payload.enquiryRef.trim().replace(/[^\w-]+/g, '-')
            : 'trip-overview'

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/pdf')
        response.setHeader('Content-Disposition', `attachment; filename="GolfSol-${ref}.pdf"`)
        response.end(Buffer.from(pdfBytes))
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Unable to generate homepage client PDF right now.'
        response.statusCode = 500
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/send-client-document', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = request.headers.authorization ?? ''
        const result = await handleSendClientDocument(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to send document right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/send-proposal-to-client', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = request.headers.authorization ?? ''
        const result = await handleSendProposalToClient(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to send proposal right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    const workspaceEmailApi = (
      path: string,
      handler: (body: unknown, env: NodeJS.ProcessEnv, meta: { authHeader: string }) => Promise<unknown>
    ) => {
      server.middlewares.use(path, async (request, response) => {
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Method not allowed' }))
          return
        }

        try {
          const rawBody = await readRequestBody(request)
          const payload = rawBody ? JSON.parse(rawBody) : {}
          const authHeader = request.headers.authorization ?? ''
          const result = await handler(payload, { ...process.env, ...serverEnv }, { authHeader })

          response.statusCode = 200
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(result))
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unable to send email right now.'
          const statusCode =
            error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
              ? error.statusCode
              : 500

          response.statusCode = statusCode
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message }))
        }
      })
    }

    workspaceEmailApi('/api/send-workspace-proposal', handleSendWorkspaceProposalToClient)
    workspaceEmailApi('/api/send-hotel-brief', handleSendHotelReservationBrief)

    workspaceEmailApi('/api/send-client-portal-email', handleSendClientPortalEmail)
    workspaceEmailApi('/api/send-website-quote-email', handleSendWebsiteQuoteEmail)
    workspaceEmailApi('/api/sync-website-quote-payment', handleSyncWebsiteQuotePortalPayment)

    server.middlewares.use('/api/admin-portal-client', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleAdminPortalClient(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-interest-ticket-reply', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handlePortalInterestTicketReply(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Unable to send ticket reply right now.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-notify', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferBookingNotify({ ...process.env, ...serverEnv }, { authHeader, payload })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-reject-no-driver', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferRejectNoDriver(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-link-verify', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handlePortalLinkVerify(payload, { ...process.env, ...serverEnv })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-link-issue', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handlePortalLinkIssue(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-booking-sweep', async (request, response) => {
      if (request.method !== 'GET' && request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferBookingNoDriverSweep({ ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-balance-reminder-sweep', async (request, response) => {
      if (request.method !== 'GET' && request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferBalanceReminderSweep({ ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-payment-admin', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferPaymentAdmin(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/site-payment-settings', async (request, response) => {
      const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
      const cookieHeader = typeof request.headers.cookie === 'string' ? request.headers.cookie : ''
      try {
        if (request.method === 'GET') {
          const result = await handleSitePaymentSettings(
            { ...process.env, ...serverEnv },
            { method: 'GET', authHeader, cookieHeader }
          )
          response.statusCode = 200
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(result))
          return
        }
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Method not allowed' }))
          return
        }
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleSitePaymentSettings(
          { ...process.env, ...serverEnv },
          { method: 'POST', authHeader, cookieHeader, body: payload }
        )
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/enquiry-payment-admin', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const cookieHeader = typeof request.headers.cookie === 'string' ? request.headers.cookie : ''
        const result = await handleEnquiryPaymentAdmin(payload, { ...process.env, ...serverEnv }, {
          authHeader,
          cookieHeader
        })
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/enquiry-transfer-upsell-email', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const cookieHeader = typeof request.headers.cookie === 'string' ? request.headers.cookie : ''
        const result = await handleEnquiryTransferUpsellEmail(payload, { ...process.env, ...serverEnv }, {
          authHeader,
          cookieHeader
        })
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-driver-assign', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const cookieHeader = typeof request.headers.cookie === 'string' ? request.headers.cookie : ''
        const result = await handleTransferDriverAssign(payload, { ...process.env, ...serverEnv }, {
          authHeader,
          cookieHeader
        })
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/admin-revenue-stats', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleAdminRevenueStats(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/package-build-admin-publish', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handlePackageBuildAdminPublish(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-refund', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferRefund(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-checkout', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferStripeCheckout(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/stripe-webhook', async (request, response) => {
      if (request.method === 'OPTIONS') {
        response.statusCode = 204
        response.end()
        return
      }
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBuffer = await readIncomingMessageBodyBuffer(request)
        const sig = request.headers['stripe-signature']
        const result = await handleStripeWebhook(rawBuffer, sig, { ...process.env, ...serverEnv })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/transfer-checkout-sync', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handleTransferCheckoutSync(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-invoice-send', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }

      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handlePortalInvoiceSend(payload, { ...process.env, ...serverEnv }, { authHeader })

        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500

        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/portal-document-view', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = await handlePortalDocumentView(request, { ...process.env, ...serverEnv }, { authHeader })
        if (result.kind === 'pdf') {
          response.statusCode = 200
          response.setHeader('Content-Type', 'application/pdf')
          response.setHeader('Content-Disposition', `inline; filename="${result.filename}"`)
          response.end(Buffer.from(result.bytes))
          return
        }
        if (result.kind === 'html') {
          response.statusCode = 200
          response.setHeader('Content-Type', 'text/html; charset=utf-8')
          response.end(result.html)
          return
        }
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not load document.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 400
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    const jsonApi = (
      path: string,
      handler: (payload: Record<string, unknown>, env: Record<string, string>, meta: Record<string, string>) => Promise<unknown>,
      opts?: { auth?: boolean; ip?: boolean }
    ) => {
      server.middlewares.use(path, async (request, response) => {
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Method not allowed' }))
          return
        }
        try {
          const rawBody = await readRequestBody(request)
          const payload = rawBody ? JSON.parse(rawBody) : {}
          const meta: Record<string, string> = {}
          if (opts?.auth) {
            meta.authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
          }
          if (opts?.ip) {
            meta.clientIp = getClientIp(request)
          }
          const result = await handler(payload, { ...process.env, ...serverEnv }, meta)
          response.statusCode = 200
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(result))
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Request failed.'
          const statusCode =
            error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
              ? error.statusCode
              : 500
          const code =
            error && typeof error === 'object' && 'code' in error && typeof error.code === 'string'
              ? error.code
              : undefined
          response.statusCode = statusCode
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify(code ? { message, code } : { message }))
        }
      })
    }

    jsonApi('/api/newsletter-subscribe', handleNewsletterSubscribe as never, { ip: true })

    server.middlewares.use('/api/weather', async (request, response) => {
      if (request.method !== 'GET') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const rawUrl =
          typeof (request as { originalUrl?: string }).originalUrl === 'string'
            ? (request as { originalUrl: string }).originalUrl
            : request.url || '/'
        const url = new URL(rawUrl, 'http://localhost')
        const result = await handleWeatherRequest(
          {
            start: url.searchParams.get('start') || '',
            end: url.searchParams.get('end') || '',
            nights: url.searchParams.get('nights') || '',
            area: url.searchParams.get('area') || ''
          },
          { ...process.env, ...serverEnv },
          { clientIp: getClientIp(request) }
        )
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Weather unavailable.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    jsonApi('/api/enquiry-contact-verify-send', handleEnquiryContactVerifySend as never, { ip: true })
    jsonApi('/api/enquiry-contact-verify-check', handleEnquiryContactVerifyCheck as never, { ip: true })
    jsonApi('/api/enquiry-admin-quote', handleEnquiryAdminQuote as never, { auth: true })
    jsonApi('/api/transfer-rebook', handleTransferRebook as never, { auth: true })
    jsonApi('/api/enquiry-admin-message', handleEnquiryAdminMessage as never, { auth: true })
    jsonApi('/api/admin-send-document', handleAdminSendDocument as never, { auth: true })
    jsonApi('/api/client-enquiry-document', handleClientEnquiryDocument as never, { auth: true })
    jsonApi('/api/client-enquiry-document-email', handleClientEnquiryDocumentEmail as never, { auth: true })
    jsonApi('/api/desk-customers', handleDeskCustomers as never, { auth: true })
    jsonApi('/api/desk-quote-decision', handleDeskQuoteDecision as never)
    jsonApi('/api/extra-transfer-request', handleExtraTransferRequest as never, { auth: true })
    jsonApi('/api/price-offer', handlePriceOffer as never, { auth: true })
    jsonApi('/api/price-offer-sweep', handlePriceOfferSweep as never)

    server.middlewares.use('/api/admin-customer-lookup', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const cookieHeader = typeof request.headers.cookie === 'string' ? request.headers.cookie : ''
        const result = await handleAdminCustomerLookup(payload, { ...process.env, ...serverEnv }, {
          authHeader,
          cookieHeader
        })
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Lookup failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message }))
      }
    })

    server.middlewares.use('/api/admin-mail', async (request, response) => {
      if (request.method !== 'POST') {
        response.statusCode = 405
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify({ message: 'Method not allowed' }))
        return
      }
      try {
        const rawBody = await readRequestBody(request)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
        const result = (await handleAdminMail(payload, { ...process.env, ...serverEnv }, { authHeader })) as {
          setCookie?: string
        } & Record<string, unknown>
        if (result?.setCookie) {
          response.setHeader('Set-Cookie', result.setCookie)
          delete result.setCookie
        }
        response.statusCode = 200
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(result))
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Request failed.'
        const statusCode =
          error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
            ? error.statusCode
            : 500
        const code =
          error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : undefined
        response.statusCode = statusCode
        response.setHeader('Content-Type', 'application/json')
        response.end(JSON.stringify(code ? { message, code } : { message }))
      }
    })

    const binaryApi = (
      path: string,
      handler: (
        payload: Record<string, unknown>,
        env: Record<string, string>,
        meta: Record<string, string>
      ) => Promise<{ filename: string; bytes: Buffer | Uint8Array }>,
      contentType: string,
      failMessage: string
    ) => {
      server.middlewares.use(path, async (request, response) => {
        if (request.method !== 'POST') {
          response.statusCode = 405
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message: 'Method not allowed' }))
          return
        }
        try {
          const rawBody = await readRequestBody(request)
          const payload = rawBody ? JSON.parse(rawBody) : {}
          const authHeader = typeof request.headers.authorization === 'string' ? request.headers.authorization : ''
          const file = await handler(payload, { ...process.env, ...serverEnv }, { authHeader })
          response.statusCode = 200
          response.setHeader('Content-Type', contentType)
          response.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`)
          response.end(Buffer.from(file.bytes))
        } catch (error) {
          const message = error instanceof Error ? error.message : failMessage
          const statusCode =
            error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
              ? error.statusCode
              : 500
          response.statusCode = statusCode
          response.setHeader('Content-Type', 'application/json')
          response.end(JSON.stringify({ message }))
        }
      })
    }

    binaryApi(
      '/api/client-enquiry-document-pdf',
      handleClientEnquiryDocumentPdf as never,
      'application/pdf',
      'Unable to generate the PDF. Please try again.'
    )
    binaryApi(
      '/api/client-enquiry-document-docx',
      handleClientEnquiryDocumentDocx as never,
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      'Unable to generate the Word document. Please try again.'
    )
  }
})

/** DNS + TLS handshake for Supabase before the deferred auth chunk executes */
const supabasePreconnectInjectPlugin = (env: Record<string, string>) => ({
  name: 'supabase-origin-preconnect',
  transformIndexHtml(html: string) {
    const raw = typeof env.VITE_SUPABASE_URL === 'string' ? env.VITE_SUPABASE_URL.trim() : ''
    if (raw === '' || !/^https?:\/\//i.test(raw)) {
      return html
    }

    try {
      const origin = new URL(raw).origin
      if (html.includes(`href="${origin}"`)) return html

      const tag = `    <link rel="dns-prefetch" href="${origin}" />\n    <link rel="preconnect" href="${origin}" crossorigin />\n`
      return html.replace('<head>', `<head>\n${tag}`)
    } catch {
      return html
    }
  }
})

/** Stamp each deploy so open SPA tabs hard-reload once (see spa-deploy-reload.ts). */
const gsolDeployIdInjectPlugin = (env: Record<string, string>) => ({
  name: 'gsol-deploy-id-inject',
  transformIndexHtml(html: string) {
    const deployId =
      (typeof env.VERCEL_GIT_COMMIT_SHA === 'string' && env.VERCEL_GIT_COMMIT_SHA.trim()) ||
      (typeof env.VITE_GSOL_DEPLOY_ID === 'string' && env.VITE_GSOL_DEPLOY_ID.trim()) ||
      `local-${Date.now().toString(36)}`
    const tag = `    <meta name="gsol-deploy-id" content="${deployId}" />\n`
    if (html.includes('name="gsol-deploy-id"')) {
      return html.replace(/<meta\s+name="gsol-deploy-id"[^>]*>/, `<meta name="gsol-deploy-id" content="${deployId}" />`)
    }
    return html.replace('<head>', `<head>\n${tag}`)
  }
})

export default defineConfig(({ mode }) => {
  const serverEnv = loadEnv(mode, process.cwd(), '')

  return {
    plugins: [
      react(),
      stripHidethisPlugin(),
      supabasePreconnectInjectPlugin(serverEnv),
      gsolDeployIdInjectPlugin(serverEnv),
      devEnquiryApiPlugin(serverEnv)
    ],
    /**
     * Rolldown emits PLUGIN_TIMINGS when the Rust build exceeds ~3s and plugin hooks dominate vs link.
     * Informative only — suppress to keep CI logs readable (see https://rolldown.rs/options/checks).
     * Use a single `build.rolldownOptions`: in Vite 8, `build.rollupOptions` is a deprecated alias of the
     * same object; splitting options across both can drop merges (e.g. `checks`) so warnings still print.
     */
    build: {
      target: 'es2022',
      sourcemap: false,
      rolldownOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return undefined
            if (id.includes('leaflet')) return 'leaflet'
            if (id.includes('framer-motion')) return 'motion'
            if (id.includes('html2canvas')) return 'html2canvas'
            if (id.includes('jspdf')) return 'jspdf'
            if (id.includes('pdf-lib')) return 'vendor-pdf-lib'
            if (id.includes('node_modules/react-dom') || id.includes('node_modules/react/')) return 'vendor-react'
            if (id.includes('lucide-react')) return 'vendor-lucide'
            if (id.includes('date-fns')) return 'vendor-date-fns'
            if (id.includes('gsap')) return 'vendor-gsap'
            if (id.includes('lenis')) return 'vendor-lenis'
            if (id.includes('react-icons')) return 'vendor-react-icons'
          }
        },
        checks: {
          pluginTimings: false
        }
      }
    },
    optimizeDeps: {
      include: ['qrcode'],
      rolldownOptions: {
        checks: {
          pluginTimings: false
        }
      }
    }
  }
})
