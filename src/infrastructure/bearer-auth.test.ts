import { describe, expect, it } from 'vitest'

import { authorizeBearer } from './bearer-auth'

describe('authorizeBearer', () => {
  const secret = 'b'.repeat(32)

  it('rejects a missing secret, header, scheme or wrong value', () => {
    expect(authorizeBearer(null, secret)?.status).toBe(401)
    expect(authorizeBearer(`Bearer ${secret}`, undefined)?.status).toBe(401)
    expect(authorizeBearer(`Basic ${secret}`, secret)?.status).toBe(401)
    expect(authorizeBearer(`Bearer ${'c'.repeat(32)}`, secret)?.status).toBe(
      401
    )
    expect(authorizeBearer('Bearer short', secret)?.status).toBe(401)
  })

  it('accepts the exact secret', () => {
    expect(authorizeBearer(`Bearer ${secret}`, secret)).toBeNull()
  })
})
