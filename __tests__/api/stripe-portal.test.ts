/**
 * @jest-environment node
 */
const create = jest.fn()

jest.mock('@/lib/auth', () => ({ auth: jest.fn() }))
jest.mock('@/lib/db/client', () => ({ db: { user: { findUnique: jest.fn() } } }))
jest.mock('@/lib/stripe', () => ({
  stripe: { billingPortal: { sessions: { create: (...a: unknown[]) => create(...a) } } },
}))

import { POST } from '@/app/api/stripe/portal/route'

const { auth } = jest.requireMock('@/lib/auth') as { auth: jest.Mock }
const { db } = jest.requireMock('@/lib/db/client') as { db: { user: { findUnique: jest.Mock } } }

describe('POST /api/stripe/portal', () => {
  beforeEach(() => {
    auth.mockReset().mockResolvedValue({ user: { id: 'u1' } })
    db.user.findUnique.mockReset().mockResolvedValue({ stripeCustomerId: 'cus_si' })
    create.mockReset().mockResolvedValue({ url: 'https://billing.stripe.com/p/session/x' })
    delete process.env.STRIPE_PORTAL_CONFIGURATION_ID
    jest.spyOn(console, 'error').mockImplementation(() => {})
  })

  it('returns a portal URL for the signed-in user', async () => {
    const res = await POST()
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ url: 'https://billing.stripe.com/p/session/x' })
    expect(create).toHaveBeenCalledWith({
      customer: 'cus_si',
      return_url: expect.stringMatching(/\/settings$/),
    })
  })

  it('uses a dedicated portal configuration when set', async () => {
    process.env.STRIPE_PORTAL_CONFIGURATION_ID = 'bpc_si'
    await POST()
    expect(create).toHaveBeenCalledWith(expect.objectContaining({ configuration: 'bpc_si' }))
  })

  it('rejects anonymous requests', async () => {
    auth.mockResolvedValue(null)
    expect((await POST()).status).toBe(401)
    expect(create).not.toHaveBeenCalled()
  })

  it('rejects users with no Stripe customer', async () => {
    db.user.findUnique.mockResolvedValue({ stripeCustomerId: null })
    expect((await POST()).status).toBe(400)
    expect(create).not.toHaveBeenCalled()
  })

  it('returns 500 if Stripe fails', async () => {
    create.mockRejectedValue(new Error('stripe down'))
    expect((await POST()).status).toBe(500)
  })
})
