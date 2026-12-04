import { NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db/client'
import { stripe } from '@/lib/stripe'

/**
 * Self-serve billing: hands the signed-in user a Stripe customer portal session
 * where they can cancel Premium (at period end, so a trial is cancelled before
 * its first charge), update their card and download invoices.
 * Uses the account's default portal configuration unless STRIPE_PORTAL_CONFIGURATION_ID is set.
 */
export async function POST() {
  const session = await auth()
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  const user = await db.user.findUnique({
    where: { id: session.user.id },
    select: { stripeCustomerId: true },
  })
  if (!user?.stripeCustomerId) {
    return NextResponse.json({ error: 'No billing account yet. Upgrade to Premium first.' }, { status: 400 })
  }

  try {
    const appUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || 'http://localhost:3000'
    const portal = await stripe.billingPortal.sessions.create({
      customer: user.stripeCustomerId,
      return_url: `${appUrl}/settings`,
      ...(process.env.STRIPE_PORTAL_CONFIGURATION_ID && {
        configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID,
      }),
    })
    return NextResponse.json({ url: portal.url })
  } catch (error) {
    console.error('[stripe-portal] failed to create portal session:', error)
    return NextResponse.json({ error: 'Could not open billing. Please try again or contact us.' }, { status: 500 })
  }
}
