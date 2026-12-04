import { Reminder, Subscription, User } from '@prisma/client'

export type ReminderWithRelations = Reminder & {
  subscription: Subscription & {
    user: User
  }
}

/**
 * Escape HTML special characters to prevent XSS attacks
 */
function escapeHtml(text: string): string {
  const map: Record<string, string> = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#039;'
  }
  return text.replace(/[&<>"']/g, (m) => map[m])
}

/**
 * Get APP_URL with fallback to localhost for development
 */
const APP_URL = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'http://localhost:3000'

/**
 * Email template for trial ending reminders
 */
export function getTrialEndingEmailTemplate(reminder: ReminderWithRelations) {
  const { subscription } = reminder

  if (!subscription.trialEndsAt) {
    throw new Error('trialEndsAt is required for trial_ending reminder')
  }

  const daysUntilEnd = Math.ceil(
    (subscription.trialEndsAt.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  )

  const subject = `Trial ending soon: ${subscription.serviceName}`

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Trial Ending Soon</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                🔥 Trial Ending Soon
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Hi ${escapeHtml(subscription.user.name || 'there')},
              </p>

              <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 16px 20px; margin: 24px 0; border-radius: 6px;">
                <p style="margin: 0; font-size: 16px; line-height: 24px; color: #991b1b; font-weight: 600;">
                  Your <strong>${escapeHtml(subscription.serviceName)}</strong> trial ends in <strong>${daysUntilEnd} ${daysUntilEnd === 1 ? 'day' : 'days'}</strong>!
                </p>
              </div>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                After your trial ends on <strong>${escapeHtml(subscription.trialEndsAt.toLocaleDateString())}</strong>, you'll be charged <strong>${escapeHtml(subscription.currency)} ${escapeHtml(subscription.amount?.toString() || '0')}/${escapeHtml(subscription.billingCycle || 'month')}</strong>.
              </p>

              <p style="margin: 0 0 30px; font-size: 16px; line-height: 24px; color: #374151;">
                Don't want to continue? Cancel now to avoid charges.
              </p>

              <!-- Buttons -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td style="padding-bottom: 12px;">
                    <a href="${escapeHtml(subscription.cancellationUrl || `${APP_URL}/dashboard`)}" style="display: block; background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.2);">
                      Cancel ${escapeHtml(subscription.serviceName)}
                    </a>
                  </td>
                </tr>
                <tr>
                  <td>
                    <a href="${APP_URL}/dashboard" style="display: block; background-color: #f3f4f6; color: #374151; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center;">
                      View Dashboard
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Managing your subscriptions so you don't have to.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

/**
 * Email template for upcoming billing reminders
 */
export function getBillingUpcomingEmailTemplate(reminder: ReminderWithRelations) {
  const { subscription } = reminder

  if (!subscription.nextBillingDate) {
    throw new Error('nextBillingDate is required for billing_upcoming reminder')
  }

  const daysUntilBilling = Math.ceil(
    (subscription.nextBillingDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24)
  )

  const subject = `Upcoming charge: ${subscription.serviceName}`

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Upcoming Billing</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                💳 Upcoming Billing
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Hi ${escapeHtml(subscription.user.name || 'there')},
              </p>

              <div style="background-color: #eff6ff; border-left: 4px solid #3b82f6; padding: 16px 20px; margin: 24px 0; border-radius: 6px;">
                <p style="margin: 0; font-size: 16px; line-height: 24px; color: #1e40af; font-weight: 600;">
                  Your <strong>${escapeHtml(subscription.serviceName)}</strong> subscription renews in <strong>${daysUntilBilling} ${daysUntilBilling === 1 ? 'day' : 'days'}</strong>.
                </p>
              </div>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                You'll be charged <strong>${escapeHtml(subscription.currency)} ${escapeHtml(subscription.amount?.toString() || '0')}</strong> on <strong>${escapeHtml(subscription.nextBillingDate.toLocaleDateString())}</strong>.
              </p>

              <p style="margin: 0 0 30px; font-size: 16px; line-height: 24px; color: #374151;">
                Want to cancel? You still have time to avoid the next charge.
              </p>

              <!-- Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${APP_URL}/dashboard" style="display: block; background: linear-gradient(135deg, #3b82f6 0%, #2563eb 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(59, 130, 246, 0.2);">
                      View Dashboard
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Managing your subscriptions so you don't have to.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

/**
 * Email template for household invites
 */
export function getHouseholdInviteEmailTemplate(params: { ownerEmail: string; token: string }) {
  const { ownerEmail, token } = params
  const acceptUrl = `${APP_URL}/household/accept/${token}`

  const subject = `${ownerEmail} invited you to their household on Subscription Incinerator`

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Household Invite</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                🏠 Household Invite
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                <strong>${escapeHtml(ownerEmail)}</strong> invited you to join their household on Subscription Incinerator.
              </p>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Once you accept, your subscriptions will show up alongside theirs in one combined view, and you'll get access to any Premium features on their plan.
              </p>

              <!-- Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${acceptUrl}" style="display: block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(249, 115, 22, 0.2);">
                      Accept Invite
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 24px 0 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
                This invite expires in 7 days. If you weren't expecting this, you can safely ignore it.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Managing your subscriptions so you don't have to.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

/**
 * Email template for password reset requests
 */
/**
 * Email template for a customer's own subscription ending (cancellation
 * confirmation + one-question exit survey), not the in-app "cancelled a
 * tracked subscription" celebration (see savingsMilestone in lib/services/email.ts).
 */
export function getCancellationEmailTemplate(params: { name: string }) {
  const name = params.name || 'there'
  const subject = "You're back on the free plan"

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Subscription ended</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #64748b 0%, #475569 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                You're back on the free plan
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Hey ${escapeHtml(name)},
              </p>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Your subscription has ended and your account is back on the free plan. Everything you've tracked is still there if you want to come back.
              </p>

              <p style="margin: 0 0 30px; font-size: 16px; line-height: 24px; color: #374151;">
                Mind telling us why you left — too expensive, didn't use it enough, missing a feature, found something else? Just reply to this email, even one line helps us fix it for the next person.
              </p>

              <p style="margin: 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
                Changed your mind? You can resubscribe any time from your dashboard.
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Managing your subscriptions so you don't have to.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

/**
 * Dunning email for a failed renewal charge, sent before Stripe's own retry
 * schedule exhausts and cancels the subscription for non-payment.
 */
export function getPaymentFailedEmailTemplate(params: { name: string }) {
  const name = params.name || 'there'
  const settingsUrl = `${APP_URL}/settings`
  const subject = 'Your payment failed — update your card to keep Premium'

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Payment failed</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                ⚠️ Payment failed
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Hey ${escapeHtml(name)},
              </p>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                We couldn't charge your card for this billing period. Update your payment details to keep your Premium access — otherwise your account will drop to the free plan once Stripe's retries run out.
              </p>

              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${settingsUrl}" style="display: block; background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(239, 68, 68, 0.2);">
                      Update payment method
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Managing your subscriptions so you don't have to.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

export function getPasswordResetEmailTemplate(params: { token: string }) {
  const { token } = params
  const resetUrl = `${APP_URL}/reset-password/${token}`

  const subject = 'Reset your Subscription Incinerator password'

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Reset Your Password</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <!-- Header -->
          <tr>
            <td style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                Reset your password
              </h1>
            </td>
          </tr>

          <!-- Content -->
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                We received a request to reset the password for your Subscription Incinerator account. Click the button below to choose a new one.
              </p>

              <!-- Button -->
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${resetUrl}" style="display: block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(249, 115, 22, 0.2);">
                      Reset Password
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 24px 0 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
                This link expires in 1 hour. If you didn't request a password reset, you can safely ignore this email - your password won't change.
              </p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                Managing your subscriptions so you don't have to.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}


export function getVerifyEmailTemplate(params: { token: string }) {
  const verifyUrl = `${APP_URL}/api/auth/verify-email?token=${encodeURIComponent(params.token)}`

  const subject = 'Confirm your email for Subscription Incinerator'

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Confirm your email</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                Confirm your email
              </h1>
            </td>
          </tr>
          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Welcome to Subscription Incinerator. Confirm this is your email address so we can send you renewal reminders and savings updates.
              </p>
              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${verifyUrl}" style="display: block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(249, 115, 22, 0.2);">
                      Confirm email
                    </a>
                  </td>
                </tr>
              </table>
              <p style="margin: 24px 0 0; font-size: 13px; line-height: 20px; color: #9ca3af;">
                This link expires in 24 hours. If you didn't create an account, you can safely ignore this email.
              </p>
            </td>
          </tr>
          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}

/**
 * Stripe trial-ending notice for the user's own Subscription Incinerator Premium
 * trial (customer.subscription.trial_will_end, ~3 days before the first charge).
 * Not to be confused with getTrialEndingEmailTemplate, which reminds users about
 * trials of the third-party subscriptions they track.
 */
export function getPremiumTrialEndingEmailTemplate(params: {
  name: string
  chargeDate: string
  amount: string
}) {
  const name = params.name || 'there'
  const billingUrl = `${APP_URL}/settings#billing`
  const subject = `Your Premium trial ends on ${params.chargeDate}: ${params.amount} will be charged`

  const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Your Premium trial is ending</title>
</head>
<body style="margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif; background-color: #f9fafb;">
  <table width="100%" cellpadding="0" cellspacing="0" style="background-color: #f9fafb; padding: 40px 20px;">
    <tr>
      <td align="center">
        <table width="600" cellpadding="0" cellspacing="0" style="background-color: #ffffff; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1); overflow: hidden;">
          <tr>
            <td style="background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); padding: 40px 30px; text-align: center;">
              <h1 style="margin: 0; color: #ffffff; font-size: 28px; font-weight: 700; letter-spacing: -0.5px;">
                🔥 Your Premium trial is ending
              </h1>
            </td>
          </tr>

          <tr>
            <td style="padding: 40px 30px;">
              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Hey ${escapeHtml(name)},
              </p>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                We practise what we preach, so here's your heads-up: your Subscription Incinerator Premium trial ends on
                <strong>${escapeHtml(params.chargeDate)}</strong>, and your card will then be charged
                <strong>${escapeHtml(params.amount)}</strong>.
              </p>

              <p style="margin: 0 0 20px; font-size: 16px; line-height: 24px; color: #374151;">
                Want to keep Premium? You don't need to do anything.
              </p>

              <p style="margin: 0 0 24px; font-size: 16px; line-height: 24px; color: #374151;">
                Don't want it? Cancel any time before ${escapeHtml(params.chargeDate)} from Settings → Billing and you won't be charged.
                It takes one click, and your free account and everything you've tracked stays put.
                Stuck? Just reply to this email and we'll cancel it for you.
              </p>

              <table width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <a href="${billingUrl}" style="display: block; background: linear-gradient(135deg, #f97316 0%, #ea580c 100%); color: #ffffff; text-decoration: none; padding: 14px 28px; border-radius: 8px; font-weight: 600; font-size: 16px; text-align: center; box-shadow: 0 2px 4px rgba(249, 115, 22, 0.2);">
                      Cancel my trial
                    </a>
                  </td>
                </tr>
              </table>

              <p style="margin: 24px 0 0; font-size: 14px; line-height: 20px; color: #6b7280;">
                The charge will show on your statement as TELALOOM SUBINCIN.
              </p>
            </td>
          </tr>

          <tr>
            <td style="background-color: #f9fafb; padding: 30px; text-align: center; border-top: 1px solid #e5e7eb;">
              <p style="margin: 0 0 8px; font-size: 14px; color: #6b7280;">
                Sent by Subscription Incinerator
              </p>
              <p style="margin: 0; font-size: 12px; color: #9ca3af;">
                You're getting this because you started a Premium trial. It's a one-off billing notice, not marketing.
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>
  `

  return { subject, html }
}
