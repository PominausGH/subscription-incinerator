import type Stripe from 'stripe'

/**
 * What the first post-trial invoice will charge, e.g. "USD 9.00/month".
 * Price amounts are in the smallest currency unit. Returns null if it can't be
 * stated as one amount (metered price, or mixed currencies).
 */
export function formatTrialCharge(subscription: Stripe.Subscription): string | null {
  const items = subscription.items?.data ?? []
  if (items.length === 0) return null
  const currency = items[0].price.currency
  let total = 0
  for (const item of items) {
    if (item.price.unit_amount == null || item.price.currency !== currency) return null
    total += item.price.unit_amount * (item.quantity ?? 1)
  }
  // ISO code, not a symbol: "$" alone is ambiguous between USD and AUD.
  const amount = new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: currency.toUpperCase(),
    currencyDisplay: 'code',
  })
    .format(total / 100)
    .replace(/\s/g, ' ')
  const interval = items[0].price.recurring?.interval
  return interval ? `${amount}/${interval}` : amount
}

/** e.g. "11 December 2026". UTC, so it matches Stripe's trial_end. */
export function formatTrialEndDate(unixSeconds: number): string {
  return new Date(unixSeconds * 1000).toLocaleDateString('en-AU', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  })
}
