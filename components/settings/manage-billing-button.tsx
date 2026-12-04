'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'

export function ManageBillingButton() {
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  async function openPortal() {
    setIsLoading(true)
    setError(null)
    try {
      const res = await fetch('/api/stripe/portal', { method: 'POST' })
      const body = await res.json().catch(() => null)
      if (!res.ok || typeof body?.url !== 'string') {
        throw new Error(typeof body?.error === 'string' ? body.error : 'Could not open billing')
      }
      window.location.href = body.url
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not open billing')
      setIsLoading(false)
    }
  }

  return (
    <div>
      <Button onClick={openPortal} disabled={isLoading}>
        {isLoading ? 'Opening…' : 'Manage billing or cancel'}
      </Button>
      {error && <p className="mt-3 text-sm text-red-600">{error}</p>}
    </div>
  )
}
