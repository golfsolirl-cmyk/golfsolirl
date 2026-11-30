import { createClient } from '@supabase/supabase-js'
import { Resend } from 'resend'
import { requireUserFromBearer } from './auth-verify-user.mjs'
import { resolveResendToAddress } from './resend-delivery-email.mjs'
import { getGsolSiteUrl } from './site-url.mjs'

const throwStatus = (message, statusCode) => {
  const err = new Error(message)
  err.statusCode = statusCode
  throw err
}

const fmtEur = (n) =>
  new Intl.NumberFormat('en-IE', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0)

const adminNotifyEmail = (env) =>
  env.ADMIN_NOTIFY_EMAIL?.trim() ||
  env.GSOL_ADMIN_EMAIL?.trim() ||
  env.CONTACT_TO_EMAIL?.trim() ||
  'info@golfsolirl.com'

/**
 * Client desk: customer tapped “I’ve paid” after bank transfer.
 * Notifies admin by email; does not mark the invoice paid.
 */
export const handlePortalReportPaid = async (body, env = process.env, meta = {}) => {
  const auth = await requireUserFromBearer(meta.authHeader, env)
  if (!auth.ok) {
    throwStatus(auth.message, auth.statusCode)
  }

  const url = env.SUPABASE_URL?.trim()
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY?.trim()
  if (!url || !serviceKey) {
    throwStatus('Supabase is not configured on the server.', 500)
  }

  const kind = typeof body?.kind === 'string' ? body.kind.trim() : 'generic'
  const id = typeof body?.id === 'string' ? body.id.trim() : ''
  const paymentReference =
    typeof body?.paymentReference === 'string' ? body.paymentReference.trim() : ''
  const title = typeof body?.title === 'string' ? body.title.trim() : 'Payment'
  const amountRaw = body?.amountEur
  const amountEur =
    typeof amountRaw === 'number' ? amountRaw : typeof amountRaw === 'string' ? Number(amountRaw) : NaN

  if (!paymentReference) {
    throwStatus('paymentReference is required.', 400)
  }

  const supabase = createClient(url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false }
  })

  const { data: profile } = await supabase
    .from('profiles')
    .select('id, email, full_name, account_reference_id, phone, activity_log')
    .eq('id', auth.user.id)
    .maybeSingle()

  const customerEmail = profile?.email || auth.user.email || 'unknown'
  const customerName = profile?.full_name || ''
  const accountRef = profile?.account_reference_id || ''
  const amountLine = Number.isFinite(amountEur) && amountEur > 0 ? fmtEur(amountEur) : '—'
  const origin = getGsolSiteUrl().replace(/\/+$/, '')
  const now = new Date().toISOString()

  if (profile?.id) {
    const log = Array.isArray(profile.activity_log) ? [...profile.activity_log] : []
    log.unshift({
      at: now,
      note: `Customer tapped I’ve paid on trip desk (${paymentReference}${amountLine !== '—' ? ` · ${amountLine}` : ''})`
    })
    await supabase.from('profiles').update({ activity_log: log.slice(0, 200) }).eq('id', profile.id)
  }

  const resendKey = env.RESEND_API_KEY?.trim()
  if (resendKey) {
    try {
      const resend = new Resend(resendKey)
      const to = resolveResendToAddress(adminNotifyEmail(env), env)
      const subject = `Customer tapped I’ve paid — ${paymentReference}`
      const html = `
        <p>A client tapped <strong>I’ve paid</strong> on the trip desk after a Monzo bank transfer.</p>
        <ul>
          <li><strong>Kind:</strong> ${kind}</li>
          ${id ? `<li><strong>Source id:</strong> ${id}</li>` : ''}
          <li><strong>Title:</strong> ${title}</li>
          <li><strong>Amount:</strong> ${amountLine}</li>
          <li><strong>Payment reference:</strong> ${paymentReference}</li>
          <li><strong>Customer:</strong> ${customerName || '—'} &lt;${customerEmail}&gt;</li>
          ${accountRef ? `<li><strong>Account ref:</strong> ${accountRef}</li>` : ''}
        </ul>
        <p>Check Monzo for the matching transfer, then mark Paid in admin.</p>
        <p><a href="${origin}/admin">Open admin</a></p>
      `
      await resend.emails.send({
        from: env.RESEND_FROM_EMAIL?.trim() || 'Golf Sol Ireland <info@golfsolirl.com>',
        to: [to],
        subject,
        html,
        reply_to: customerEmail !== 'unknown' ? customerEmail : undefined
      })
    } catch (e) {
      console.warn('[portal-report-paid] email', e instanceof Error ? e.message : e)
    }
  } else {
    console.warn('[portal-report-paid] RESEND_API_KEY missing — skipping admin email')
  }

  return {
    ok: true,
    message: 'Thanks — we told the desk. We’ll match your Monzo transfer shortly.'
  }
}
