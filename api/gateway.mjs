/**
 * Single Vercel Serverless entry for all /api/* routes (Hobby plan function limit).
 * vercel.json rewrites each public path to /api/gateway?r=...
 */
import { handleEnquirySubmission, handleTermsEmailRequest } from '../server/enquiry-service.mjs'
import { getFormEmailPreviewHtml } from '../server/form-email-browser-preview.mjs'
import { getBrandedSampleDocumentPreviewHtml } from '../server/branded-sample-document-html.mjs'
import { handleMagicLinkRequest } from '../server/magic-link-service.mjs'
import { handleSyncPortalProfile } from '../server/sync-portal-profile-service.mjs'
import { handlePortalTripWorkspaceSave } from '../server/portal-trip-workspace-save-service.mjs'
import { handleProfileMe } from '../server/profile-me-service.mjs'
import { handlePortalContactSetup } from '../server/portal-contact-setup-service.mjs'
import { handlePortalDashboardBootstrap } from '../server/portal-dashboard-bootstrap-service.mjs'
import { handlePortalForgotReference } from '../server/portal-forgot-reference-service.mjs'
import { handleSendClientPortalEmail } from '../server/client-portal-email-service.mjs'
import { handleSendWebsiteQuoteEmail } from '../server/website-quote-email.mjs'
import { handleSyncWebsiteQuotePortalPayment } from '../server/sync-website-quote-portal-payment.mjs'
import { createProposalFilename, createProposalPdf } from '../server/proposal-service.mjs'
import { buildHomepageBrandedClientPdfBytes } from '../server/homepage-branded-client-pdf.mjs'
import { handleSendClientDocument } from '../server/send-client-document-service.mjs'
import {
  handleSendHotelReservationBrief,
  handleSendWorkspaceProposalToClient
} from '../server/admin-workspace-email-service.mjs'
import { handleSendProposalToClient } from '../server/send-proposal-client-service.mjs'
import { handleAdminPortalClient } from '../server/admin-portal-client-service.mjs'
import { handlePackageBuildAdminPublish } from '../server/package-build-admin-publish-service.mjs'
import { handlePortalInterestTicketReply } from '../server/portal-interest-ticket-reply-service.mjs'
import { handleTransferBookingNotify } from '../server/transfer-booking-notify-service.mjs'
import {
  handleTransferBookingNoDriverSweep,
  handleTransferRejectNoDriver
} from '../server/transfer-booking-no-driver-service.mjs'
import { handleTransferRebook } from '../server/transfer-unpaid-cancel-service.mjs'
import { handleTransferBalanceReminderSweep, handleTransferPaymentAdmin } from '../server/transfer-payment-service.mjs'
import { handleExtraTransferRequest } from '../server/extra-transfer-request-service.mjs'
import { handlePriceOffer, handlePriceOfferSweep } from '../server/price-offer-service.mjs'
import { handleAdminRevenueStats } from '../server/admin-revenue-stats-service.mjs'
import { handleTransferRefund } from '../server/transfer-refund-service.mjs'
import { handleRegeneratePortalPdfs } from '../server/transfer-portal-regenerate-pdfs.mjs'
import { guardHomepageClientPdfRequest, guardProposalPdfRequest } from '../server/pdf-route-guards.mjs'
import { handleTripReviewSubmit } from '../server/trip-review-submit-service.mjs'
import { handleWebsiteTestimonialSubmit } from '../server/website-testimonial-service.mjs'
import { handleNewsletterSubscribe } from '../server/newsletter-subscribe-service.mjs'
import { handleWeatherRequest } from '../server/weather-service.mjs'
import { handlePortalInvoiceSend } from '../server/portal-invoice-send-service.mjs'
import { handlePortalLinkIssue, handlePortalLinkVerify } from '../server/portal-link-context-service.mjs'
import { handleStripeWebhook } from '../server/stripe-webhook-service.mjs'
import { handleTransferStripeCheckout } from '../server/transfer-checkout-service.mjs'
import { handleTransferCheckoutSync } from '../server/transfer-checkout-sync-service.mjs'
import {
  handleEnquiryContactVerifyCheck,
  handleEnquiryContactVerifySend
} from '../server/enquiry-contact-verify-service.mjs'
import { handleEnquiryAdminMessage, handleEnquiryAdminQuote } from '../server/enquiry-admin-quote-service.mjs'
import { handleSitePaymentSettings } from '../server/site-payment-settings-service.mjs'
import { handleBrandKit } from '../server/brand-kit-service.mjs'
import { handleLaunchOfferPublic, handleTowAdmin } from '../server/tow-admin-service.mjs'
import { handleEnquiryPaymentAdmin } from '../server/enquiry-payment-service.mjs'
import { handleEnquiryTransferUpsellEmail } from '../server/enquiry-transfer-upsell-email.mjs'
import { handleTransferDriverAssign } from '../server/transfer-driver-assign-service.mjs'
import { handleAdminSendDocument } from '../server/admin-send-document-service.mjs'
import { handleClientEnquiryDocument } from '../server/client-enquiry-document-service.mjs'
import {
  handleClientEnquiryDocumentDocx,
  handleClientEnquiryDocumentEmail,
  handleClientEnquiryDocumentPdf
} from '../server/client-enquiry-document-email.mjs'
import { handleAdminMail, handleGmailOauthCallback } from '../server/admin-mail-service.mjs'
import { handleDeskCustomers, handleDeskQuoteDecision } from '../server/desk-quote-service.mjs'
import { handleAdminCustomerLookup } from '../server/admin-customer-lookup-service.mjs'
import { handleMonzoPay } from '../server/monzo-pay-service.mjs'
import { handleDriverPassConfirmPickup, handleDriverPassLookup } from '../server/driver-pass-service.mjs'
import { generateDriverPassQrPng } from '../server/driver-pass-qr.mjs'
import { handlePortalReportPaid } from '../server/portal-report-paid-service.mjs'
import { handlePortalDocumentView } from '../server/portal-document-view-service.mjs'
import { handlePdfRuntimeSmoke } from '../server/pdf-runtime-smoke-service.mjs'
import { readIncomingMessageBodyUtf8, readIncomingMessageBodyBuffer } from '../server/vercel-read-body.mjs'
import {
  handleAdminLogin,
  handleAdminLogout,
  handleAdminSessionCheck
} from '../server/admin-session.mjs'
import {
  handlePortalLogin,
  handlePortalOtpLogout,
  handlePortalOtpSend,
  handlePortalOtpVerify,
  handlePortalTokenOpen
} from '../server/portal-otp-auth.mjs'
import { bindRequestCookieHeader, clearRequestCookieHeader } from '../server/auth-request-context.mjs'

const readStreamBody = (req) =>
  new Promise((resolve, reject) => {
    let body = ''
    req.on('data', (chunk) => {
      body += chunk
    })
    req.on('end', () => {
      resolve(body)
    })
    req.on('error', reject)
  })

const getClientIp = (req) => {
  const forwarded = req.headers['x-forwarded-for']
  if (typeof forwarded === 'string' && forwarded.trim() !== '') {
    return forwarded.split(',')[0]?.trim() ?? 'unknown'
  }
  return req.socket?.remoteAddress ?? 'unknown'
}

/** Baseline headers on every gateway response (JSON, HTML previews, PDF, webhook ack). */
const applyApiSecurityHeaders = (res) => {
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
}

const jsonEnd = (res, statusCode, payload, setCookie) => {
  applyApiSecurityHeaders(res)
  res.statusCode = statusCode
  res.setHeader('Content-Type', 'application/json')
  if (setCookie) {
    if (Array.isArray(setCookie)) {
      res.setHeader('Set-Cookie', setCookie)
    } else {
      res.setHeader('Set-Cookie', setCookie)
    }
  }
  res.end(JSON.stringify(payload))
}

const resolveRouteKey = (req) => {
  const q = req.query?.r
  if (typeof q === 'string' && q.trim()) {
    return q.trim()
  }
  if (Array.isArray(q) && typeof q[0] === 'string' && q[0].trim()) {
    return q[0].trim()
  }
  const url = typeof req.url === 'string' ? req.url : ''
  const i = url.indexOf('?')
  if (i === -1) {
    return ''
  }
  return new URLSearchParams(url.slice(i + 1)).get('r')?.trim() ?? ''
}

export default async function handler(req, res) {
  const route = resolveRouteKey(req)
  bindRequestCookieHeader(req)

  if (!route) {
    clearRequestCookieHeader()
    jsonEnd(res, 404, { message: 'Not found.' })
    return
  }

  try {
    switch (route) {
      case 'enquiry': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        let waitUntilFn = null
        try {
          const vercelFns = await import('@vercel/functions')
          waitUntilFn = typeof vercelFns.waitUntil === 'function' ? vercelFns.waitUntil : null
        } catch {
          /* non-Vercel */
        }
        const result = await handleEnquirySubmission(payload, process.env, {
          waitUntil: waitUntilFn ?? undefined,
          clientIp: getClientIp(req)
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'terms-email': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleTermsEmailRequest(payload, process.env)
        jsonEnd(res, 200, result)
        return
      }

      case 'email-preview-html': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        try {
          const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost')
            .split(',')[0]
            ?.trim()
          const protoRaw = String(req.headers['x-forwarded-proto'] || 'https')
            .split(',')[0]
            ?.trim()
          const safeProto = protoRaw === 'http' || protoRaw === 'https' ? protoRaw : 'https'
          const urlPath = typeof req.url === 'string' ? req.url : '/'
          const u = new URL(urlPath, `${safeProto}://${host}`)
          const t = u.searchParams.get('t')?.trim() || 'enquiry-customer'
          const origin = `${safeProto}://${host}`
          const html = getFormEmailPreviewHtml(t, origin)
          applyApiSecurityHeaders(res)
          res.statusCode = 200
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(html)
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Bad request'
          jsonEnd(res, 400, { message })
        }
        return
      }

      case 'sample-branded-document-html': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        try {
          const html = getBrandedSampleDocumentPreviewHtml()
          applyApiSecurityHeaders(res)
          res.statusCode = 200
          res.setHeader('Content-Type', 'text/html; charset=utf-8')
          res.setHeader('Cache-Control', 'no-store')
          res.end(html)
        } catch (e) {
          const message = e instanceof Error ? e.message : 'Bad request'
          jsonEnd(res, 400, { message })
        }
        return
      }

      case 'portal-document-view': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        try {
          const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
          const result = await handlePortalDocumentView(req, process.env, { authHeader })
          applyApiSecurityHeaders(res)
          if (result.kind === 'pdf') {
            res.statusCode = 200
            res.setHeader('Content-Type', 'application/pdf')
            res.setHeader('Content-Disposition', `inline; filename="${result.filename}"`)
            res.setHeader('Cache-Control', 'private, no-store')
            res.end(Buffer.from(result.bytes))
            return
          }
          if (result.kind === 'html') {
            res.statusCode = 200
            res.setHeader('Content-Type', 'text/html; charset=utf-8')
            res.setHeader('Cache-Control', 'private, no-store')
            res.end(result.html)
            return
          }
          jsonEnd(res, 200, result)
        } catch (e) {
          const statusCode =
            e && typeof e === 'object' && 'statusCode' in e ? Number(e.statusCode) || 400 : 400
          jsonEnd(res, statusCode, { message: e instanceof Error ? e.message : 'Could not load document.' })
        }
        return
      }

      case 'sync-portal-profile': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = req.headers.authorization ?? ''
        const result = await handleSyncPortalProfile(process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'profile-me': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = req.headers.authorization ?? ''
        const result = await handleProfileMe(process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-contact-setup': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePortalContactSetup(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-dashboard-bootstrap': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePortalDashboardBootstrap(process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-trip-workspace-save': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePortalTripWorkspaceSave(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'magic-link': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleMagicLinkRequest(payload, process.env, { clientIp: getClientIp(req) })
        jsonEnd(res, 200, result)
        return
      }

      case 'proposal-pdf': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        await guardProposalPdfRequest(req, process.env, getClientIp)
        const rawBody = await readIncomingMessageBodyUtf8(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const { pdfBytes, proposal } = await createProposalPdf(payload)
        const filename = createProposalFilename(proposal.proposalId)
        applyApiSecurityHeaders(res)
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
        res.end(Buffer.from(pdfBytes))
        return
      }

      case 'homepage-client-pdf': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        await guardHomepageClientPdfRequest(req, process.env, getClientIp)
        const rawBody = await readIncomingMessageBodyUtf8(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const pdfBytes = await buildHomepageBrandedClientPdfBytes(payload)
        const ref =
          typeof payload.enquiryRef === 'string' && payload.enquiryRef.trim()
            ? payload.enquiryRef.trim().replace(/[^\w-]+/g, '-')
            : 'trip-overview'
        applyApiSecurityHeaders(res)
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', `attachment; filename="GolfSol-${ref}.pdf"`)
        res.end(Buffer.from(pdfBytes))
        return
      }

      case 'send-client-document': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = req.headers.authorization ?? ''
        const result = await handleSendClientDocument(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'send-proposal-to-client': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const authHeader = req.headers.authorization ?? ''
        const result = await handleSendProposalToClient(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'send-client-portal-email': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleSendClientPortalEmail(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'send-website-quote-email': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleSendWebsiteQuoteEmail(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'sync-website-quote-payment': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleSyncWebsiteQuotePortalPayment(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'send-hotel-brief': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleSendHotelReservationBrief(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'send-workspace-proposal': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleSendWorkspaceProposalToClient(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'admin-portal-client': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleAdminPortalClient(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-interest-ticket-reply': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePortalInterestTicketReply(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-link-verify': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalLinkVerify(payload, process.env)
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-link-issue': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePortalLinkIssue(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-notify': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferBookingNotify(process.env, { authHeader, payload })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-reject-no-driver': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferRejectNoDriver(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-booking-sweep': {
        if (req.method !== 'GET' && req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferBookingNoDriverSweep(process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-rebook': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferRebook(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-balance-reminder-sweep': {
        if (req.method !== 'GET' && req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferBalanceReminderSweep(process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-payment-admin': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferPaymentAdmin(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'extra-transfer-request': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleExtraTransferRequest(payload, process.env, { authHeader })
        if (result && result.ok === false && result.code === 'TABLE_MISSING') {
          jsonEnd(res, 503, result)
          return
        }
        jsonEnd(res, 200, result)
        return
      }

      case 'price-offer': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePriceOffer(payload, process.env, { authHeader })
        if (result && result.ok === false && result.code === 'TABLE_MISSING') {
          jsonEnd(res, 503, result)
          return
        }
        jsonEnd(res, 200, result)
        return
      }

      case 'price-offer-sweep': {
        if (req.method !== 'GET' && req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePriceOfferSweep(process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'tow-admin': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        const result = await handleTowAdmin(process.env, {
          method: 'POST',
          authHeader,
          cookieHeader,
          body: payload
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'launch-offer': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const result = await handleLaunchOfferPublic(process.env)
        jsonEnd(res, 200, result)
        return
      }

      case 'brand-kit': {
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        const urlObj = new URL(req.url || '/', 'http://localhost')
        const tokenFromQuery = urlObj.searchParams.get('token') || ''
        if (req.method === 'GET') {
          try {
            const result = await handleBrandKit(process.env, {
              method: 'GET',
              authHeader,
              cookieHeader,
              token: tokenFromQuery
            })
            jsonEnd(res, 200, result)
          } catch (e) {
            const statusCode = e && typeof e === 'object' && 'statusCode' in e ? Number(e.statusCode) || 400 : 400
            const message = e instanceof Error ? e.message : 'Bad request'
            jsonEnd(res, statusCode, { message })
          }
          return
        }
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        try {
          const raw = await readIncomingMessageBodyUtf8(req)
          const payload = raw ? JSON.parse(raw) : {}
          const result = await handleBrandKit(process.env, {
            method: 'POST',
            authHeader,
            cookieHeader,
            body: payload,
            token: tokenFromQuery
          })
          jsonEnd(res, 200, result)
        } catch (e) {
          const statusCode = e && typeof e === 'object' && 'statusCode' in e ? Number(e.statusCode) || 400 : 400
          const message = e instanceof Error ? e.message : 'Bad request'
          jsonEnd(res, statusCode, { message })
        }
        return
      }

      case 'site-payment-settings': {
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        if (req.method === 'GET') {
          const result = await handleSitePaymentSettings(process.env, {
            method: 'GET',
            authHeader,
            cookieHeader
          })
          jsonEnd(res, 200, result)
          return
        }
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handleSitePaymentSettings(process.env, {
          method: 'POST',
          authHeader,
          cookieHeader,
          body: payload
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'enquiry-payment-admin': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        const result = await handleEnquiryPaymentAdmin(payload, process.env, { authHeader, cookieHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'enquiry-transfer-upsell-email': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        try {
          const result = await handleEnquiryTransferUpsellEmail(payload, process.env, { authHeader, cookieHeader })
          jsonEnd(res, 200, result)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Request failed.'
          const statusCode =
            error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
              ? error.statusCode
              : 500
          jsonEnd(res, statusCode, { message })
        }
        return
      }

      case 'transfer-driver-assign': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        try {
          const result = await handleTransferDriverAssign(payload, process.env, { authHeader, cookieHeader })
          jsonEnd(res, 200, result)
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Request failed.'
          const statusCode =
            error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
              ? error.statusCode
              : 500
          jsonEnd(res, statusCode, { message })
        }
        return
      }

      case 'admin-revenue-stats': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleAdminRevenueStats(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'package-build-admin-publish': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePackageBuildAdminPublish(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-refund': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferRefund(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'regenerate-portal-pdfs': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleRegeneratePortalPdfs(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-checkout': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferStripeCheckout(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'transfer-checkout-sync': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleTransferCheckoutSync(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'trip-review-submit': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handleTripReviewSubmit(process.env, { payload })
        jsonEnd(res, 200, result)
        return
      }

      case 'newsletter-subscribe': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handleNewsletterSubscribe(payload, process.env, {
          clientIp: getClientIp(req)
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'weather': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const urlObj = new URL(req.url || '/', 'http://localhost')
        const pick = (key) => {
          const q = req.query?.[key]
          if (typeof q === 'string' && q.trim()) return q.trim()
          if (Array.isArray(q) && typeof q[0] === 'string') return q[0].trim()
          return urlObj.searchParams.get(key)?.trim() || ''
        }
        try {
          const result = await handleWeatherRequest(
            {
              start: pick('start'),
              end: pick('end'),
              nights: pick('nights'),
              area: pick('area')
            },
            process.env,
            { clientIp: getClientIp(req) }
          )
          applyApiSecurityHeaders(res)
          res.statusCode = 200
          res.setHeader('Content-Type', 'application/json')
          res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400')
          res.end(JSON.stringify(result))
        } catch (e) {
          const statusCode =
            e && typeof e === 'object' && 'statusCode' in e ? Number(e.statusCode) || 400 : 400
          // Quiet failure for the card — avoid noisy 5xx spam in client consoles when possible.
          jsonEnd(res, statusCode, { message: e instanceof Error ? e.message : 'Weather unavailable.' })
        }
        return
      }

      case 'website-testimonial': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handleWebsiteTestimonialSubmit(process.env, {
          payload,
          clientIp: getClientIp(req)
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-invoice-send': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handlePortalInvoiceSend(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'enquiry-contact-verify-send': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleEnquiryContactVerifySend(payload, process.env, {
          clientIp: getClientIp(req)
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'enquiry-contact-verify-check': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleEnquiryContactVerifyCheck(payload, process.env, {
          clientIp: getClientIp(req)
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'enquiry-admin-quote': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleEnquiryAdminQuote(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'enquiry-admin-message': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleEnquiryAdminMessage(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'admin-send-document': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleAdminSendDocument(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'client-enquiry-document': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleClientEnquiryDocument(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'client-enquiry-document-email': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleClientEnquiryDocumentEmail(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'client-enquiry-document-pdf': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const file = await handleClientEnquiryDocumentPdf(payload, process.env, { authHeader })
        applyApiSecurityHeaders(res)
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/pdf')
        res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`)
        res.end(Buffer.from(file.bytes))
        return
      }

      case 'client-enquiry-document-docx': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const file = await handleClientEnquiryDocumentDocx(payload, process.env, { authHeader })
        applyApiSecurityHeaders(res)
        res.statusCode = 200
        res.setHeader(
          'Content-Type',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
        )
        res.setHeader('Content-Disposition', `attachment; filename="${file.filename}"`)
        res.end(Buffer.from(file.bytes))
        return
      }

      case 'admin-mail': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const authHeader = req.headers.authorization ?? ''
        const rawBody = await readStreamBody(req)
        const payload = rawBody ? JSON.parse(rawBody) : {}
        const result = await handleAdminMail(payload, process.env, { authHeader })
        if (result && typeof result === 'object' && 'setCookie' in result && result.setCookie) {
          res.setHeader('Set-Cookie', String(result.setCookie))
          delete result.setCookie
        }
        jsonEnd(res, 200, result)
        return
      }

      case 'gmail-oauth-callback': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const urlPath = typeof req.url === 'string' ? req.url : '/'
        const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost')
          .split(',')[0]
          ?.trim()
        const protoRaw = String(req.headers['x-forwarded-proto'] || 'https')
          .split(',')[0]
          ?.trim()
        const safeProto = protoRaw === 'http' || protoRaw === 'https' ? protoRaw : 'https'
        const u = new URL(urlPath, `${safeProto}://${host}`)
        const pick = (key) => {
          const q = req.query?.[key]
          if (typeof q === 'string' && q.trim()) return q.trim()
          if (Array.isArray(q) && typeof q[0] === 'string') return q[0].trim()
          return u.searchParams.get(key)?.trim() || ''
        }
        const outcome = await handleGmailOauthCallback(
          {
            code: pick('code'),
            state: pick('state'),
            error: pick('error'),
            cookieHeader: req.headers.cookie ?? ''
          },
          process.env
        )
        applyApiSecurityHeaders(res)
        if (outcome.setCookie) {
          res.setHeader('Set-Cookie', outcome.setCookie)
        }
        res.statusCode = 302
        res.setHeader('Location', outcome.redirectTo)
        res.end()
        return
      }

      case 'stripe-webhook': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const rawBuffer = await readIncomingMessageBodyBuffer(req)
        const sig = req.headers['stripe-signature']
        const result = await handleStripeWebhook(rawBuffer, sig, process.env)
        jsonEnd(res, 200, result)
        return
      }

      case 'desk-customers': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const result = await handleDeskCustomers(payload, process.env, { authHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'admin-customer-lookup': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const authHeader = typeof req.headers?.authorization === 'string' ? req.headers.authorization : ''
        const cookieHeader = typeof req.headers?.cookie === 'string' ? req.headers.cookie : ''
        const result = await handleAdminCustomerLookup(payload, process.env, { authHeader, cookieHeader })
        jsonEnd(res, 200, result)
        return
      }

      case 'desk-quote-decision': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handleDeskQuoteDecision(payload, process.env)
        jsonEnd(res, 200, result)
        return
      }

      case 'monzo-pay': {
        if (req.method !== 'POST' && req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        let payload = {}
        if (req.method === 'POST') {
          const raw = await readIncomingMessageBodyUtf8(req)
          payload = raw ? JSON.parse(raw) : {}
        }
        const urlObj = new URL(req.url || '/', 'http://localhost')
        const query = Object.fromEntries(urlObj.searchParams.entries())
        const result = await handleMonzoPay(process.env, {
          method: req.method,
          body: payload,
          query
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'pdf-runtime-smoke': {
        if (req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        try {
          const result = await handlePdfRuntimeSmoke(process.env)
          jsonEnd(res, 200, result)
        } catch (e) {
          jsonEnd(res, 500, {
            ok: false,
            message: e instanceof Error ? e.message : 'PDF runtime smoke failed.',
            vercel: Boolean(process.env.VERCEL),
            chromiumPackUrl:
              process.env.GSOL_CHROMIUM_PACK_URL ||
              'https://github.com/Sparticuz/chromium/releases/download/v138.0.2/chromium-v138.0.2-pack.tar'
          })
        }
        return
      }

      case 'driver-pass': {
        if (req.method !== 'POST' && req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        let payload = {}
        if (req.method === 'POST') {
          const raw = await readIncomingMessageBodyUtf8(req)
          payload = raw ? JSON.parse(raw) : {}
        }
        const urlObj = new URL(req.url || '/', 'http://localhost')
        const query = Object.fromEntries(urlObj.searchParams.entries())
        const action = String(payload.action || query.action || 'get').trim()
        if (action === 'qr') {
          const token = String(payload.token || query.token || '').trim()
          const lookup = await handleDriverPassLookup(process.env, { token })
          const passUrl = lookup.passUrl
          const png = await generateDriverPassQrPng(passUrl)
          applyApiSecurityHeaders(res)
          res.statusCode = 200
          res.setHeader('Content-Type', 'image/png')
          res.setHeader('Cache-Control', 'private, max-age=60')
          res.end(png)
          return
        }
        if (action === 'confirm-pickup') {
          try {
            const result = await handleDriverPassConfirmPickup(process.env, {
              token: String(payload.token || query.token || '').trim() || undefined,
              driverToken: String(payload.driverToken || query.driverToken || '').trim() || undefined
            })
            jsonEnd(res, 200, result)
          } catch (error) {
            const message = error instanceof Error ? error.message : 'Request failed.'
            const statusCode =
              error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
                ? error.statusCode
                : 500
            jsonEnd(res, statusCode, { message })
          }
          return
        }
        const token = String(payload.token || query.token || '').trim()
        const rawScan = String(payload.rawScan || query.rawScan || '').trim()
        const driverToken = String(payload.driverToken || query.driverToken || '').trim()
        const result = await handleDriverPassLookup(process.env, {
          token: token || undefined,
          rawScan: rawScan || undefined,
          driverToken: driverToken || undefined
        })
        jsonEnd(res, 200, result)
        return
      }


      case 'admin-login': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handleAdminLogin(payload, process.env, { clientIp: getClientIp(req) })
        jsonEnd(res, 200, { ok: result.ok }, result.setCookie)
        return
      }

      case 'admin-logout': {
        if (req.method !== 'POST' && req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const result = handleAdminLogout(process.env)
        jsonEnd(res, 200, result, result.setCookie)
        return
      }

      case 'admin-session-check': {
        if (req.method !== 'GET' && req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const result = handleAdminSessionCheck(process.env, { cookieHeader: req.headers?.cookie })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-login': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalLogin(payload, process.env, { clientIp: getClientIp(req) })
        const { setCookie, ...rest } = result
        jsonEnd(res, 200, rest, setCookie)
        return
      }

      case 'portal-forgot-reference': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalForgotReference(payload, process.env, { clientIp: getClientIp(req) })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-report-paid': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalReportPaid(payload, process.env, {
          authHeader: req.headers.authorization
        })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-token-open': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalTokenOpen(payload, process.env, { clientIp: getClientIp(req) })
        const { setCookie, ...rest } = result
        jsonEnd(res, 200, rest, setCookie)
        return
      }

      case 'portal-otp-send': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalOtpSend(payload, process.env, { clientIp: getClientIp(req) })
        jsonEnd(res, 200, result)
        return
      }

      case 'portal-otp-verify': {
        if (req.method !== 'POST') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const raw = await readIncomingMessageBodyUtf8(req)
        const payload = raw ? JSON.parse(raw) : {}
        const result = await handlePortalOtpVerify(payload, process.env)
        jsonEnd(res, 200, { ok: result.ok, profileId: result.profileId }, result.setCookie)
        return
      }

      case 'portal-otp-logout': {
        if (req.method !== 'POST' && req.method !== 'GET') {
          jsonEnd(res, 405, { message: 'Method not allowed' })
          return
        }
        const result = handlePortalOtpLogout(process.env)
        jsonEnd(res, 200, result, result.setCookie)
        return
      }

      default:
        jsonEnd(res, 404, { message: 'Unknown API route.' })
        return
    }
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Request failed.'
    const statusCode =
      error && typeof error === 'object' && 'statusCode' in error && typeof error.statusCode === 'number'
        ? error.statusCode
        : 500
    const code =
      error && typeof error === 'object' && 'code' in error && typeof error.code === 'string' ? error.code : undefined
    jsonEnd(res, statusCode, code ? { message, code } : { message })
  } finally {
    clearRequestCookieHeader()
  }
}
