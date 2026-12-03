/**
 * @jest-environment node
 */
const constructEvent = jest.fn()

jest.mock('@/lib/db/client', () => ({ db: { user: { findUnique: jest.fn() } } }))
jest.mock('@/lib/notifications/email', () => ({
  sendWebhookFailureAlert: jest.fn(),
  sendCancellationEmail: jest.fn(),
  sendPaymentFailedEmail: jest.fn(),
  sendPremiumTrialEndingEmail: jest.fn(),
}))
jest.mock('@/lib/stripe', () => ({
  stripe: { webhooks: { constructEvent: (...a: unknown[]) => constructEvent(...a) } },
}))

import { NextRequest } from 'next/server'
import { POST } from '@/app/api/stripe/webhook/route'
import { formatTrialCharge, formatTrialEndDate } from '@/lib/stripe-trial'
import type Stripe from 'stripe'

const { db } = jest.requireMock('@/lib/db/client') as { db: { user: { findUnique: jest.Mock } } }
const { sendPremiumTrialEndingEmail, sendWebhookFailureAlert } = jest.requireMock('@/lib/notifications/email') as {
  sendPremiumTrialEndingEmail: jest.Mock
  sendWebhookFailureAlert: jest.Mock
}

// 2026-12-11T00:00:00Z
const TRIAL_END = 1796947200

const sub = (over: Record<string, unknown> = {}) => ({
  id: 'sub_1',
  customer: 'cus_si',
  status: 'trialing',
  cancel_at_period_end: false,
  trial_end: TRIAL_END,
  metadata: { product: 'subscription-incinerator' },
  items: { data: [{ quantity: 1, price: { unit_amount: 900, currency: 'usd', recurring: { interval: 'month' } } }] },
  ...over,
})

const send = (object: Record<string, unknown>) => {
  constructEvent.mockReturnValue({ id: 'evt_1', type: 'customer.subscription.trial_will_end', data: { object } })
  return POST(new NextRequest('http://x/api/stripe/webhook', { method: 'POST', body: '{}', headers: { 'stripe-signature': 'sig' } }))
}

describe('customer.subscription.trial_will_end', () => {
  beforeEach(() => {
    db.user.findUnique.mockReset().mockResolvedValue({ email: 'u@example.com', name: 'Sam' })
    sendPremiumTrialEndingEmail.mockReset()
    sendWebhookFailureAlert.mockReset()
    jest.spyOn(console, 'log').mockImplementation(() => {})
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('emails the user the charge date and amount', async () => {
    const res = await send(sub())
    expect(res.status).toBe(200)
    expect(db.user.findUnique).toHaveBeenCalledWith({ where: { stripeCustomerId: 'cus_si' } })
    expect(sendPremiumTrialEndingEmail).toHaveBeenCalledWith({
      toEmail: 'u@example.com',
      name: 'Sam',
      chargeDate: '11 December 2026',
      amount: 'USD 9.00/month',
    })
  })

  it("ignores another product's trial", async () => {
    const res = await send(sub({ metadata: { product: 'brightpath' } }))
    expect(res.status).toBe(200)
    expect(db.user.findUnique).not.toHaveBeenCalled()
    expect(sendPremiumTrialEndingEmail).not.toHaveBeenCalled()
  })

  it('ignores an untagged subscription with no matching user', async () => {
    db.user.findUnique.mockResolvedValue(null)
    const res = await send(sub({ metadata: {} }))
    expect(res.status).toBe(200)
    expect(sendPremiumTrialEndingEmail).not.toHaveBeenCalled()
    expect(sendWebhookFailureAlert).not.toHaveBeenCalled()
  })

  it('skips a trial already set to cancel', async () => {
    await send(sub({ cancel_at_period_end: true }))
    expect(sendPremiumTrialEndingEmail).not.toHaveBeenCalled()
  })

  it('skips a subscription that is no longer trialing', async () => {
    await send(sub({ status: 'active' }))
    expect(sendPremiumTrialEndingEmail).not.toHaveBeenCalled()
  })

  it('returns 500 and alerts when the email fails, so Stripe retries', async () => {
    sendPremiumTrialEndingEmail.mockRejectedValue(new Error('smtp down'))
    const res = await send(sub())
    expect(res.status).toBe(500)
    expect(sendWebhookFailureAlert).toHaveBeenCalled()
  })
})

describe('trial formatting', () => {
  const s = (items: unknown[]) => ({ items: { data: items } }) as unknown as Stripe.Subscription

  it('sums items and quantities', () => {
    expect(formatTrialCharge(s([
      { quantity: 2, price: { unit_amount: 500, currency: 'aud', recurring: { interval: 'year' } } },
      { quantity: 1, price: { unit_amount: 250, currency: 'aud', recurring: { interval: 'year' } } },
    ]))).toBe('AUD 12.50/year')
  })

  it('returns null for metered or mixed-currency prices', () => {
    expect(formatTrialCharge(s([{ price: { unit_amount: null, currency: 'usd' } }]))).toBeNull()
    expect(formatTrialCharge(s([
      { price: { unit_amount: 100, currency: 'usd' } },
      { price: { unit_amount: 100, currency: 'aud' } },
    ]))).toBeNull()
    expect(formatTrialCharge(s([]))).toBeNull()
  })

  it('formats the trial end in UTC', () => {
    expect(formatTrialEndDate(TRIAL_END)).toBe('11 December 2026')
  })
})
