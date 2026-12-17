import { describe, expect, it } from 'vitest'

import {
  isLoginBlocked,
  MAX_FAILURES_PER_ACCOUNT,
  MAX_FAILURES_PER_IP,
} from './login-policy'

describe('isLoginBlocked', () => {
  it('allows attempts under both limits', () => {
    expect(
      isLoginBlocked({
        account: MAX_FAILURES_PER_ACCOUNT - 1,
        ip: MAX_FAILURES_PER_IP - 1,
      })
    ).toBe(false)
  })

  it('blocks an account targeted from many addresses', () => {
    expect(isLoginBlocked({ account: MAX_FAILURES_PER_ACCOUNT, ip: 1 })).toBe(
      true
    )
  })

  it('blocks one address spraying many accounts', () => {
    expect(isLoginBlocked({ account: 0, ip: MAX_FAILURES_PER_IP })).toBe(true)
  })
})
