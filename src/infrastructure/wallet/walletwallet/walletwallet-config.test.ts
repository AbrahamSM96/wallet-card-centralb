import { beforeEach, describe, expect, it, vi } from 'vitest'

beforeEach(() => {
  vi.resetModules()
  process.env.APP_URL = 'https://example.com'
  process.env.DATABASE_URL = 'postgres://example:example@localhost/example'
  process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-characters'
  process.env.WALLETWALLET_API_KEY = 'ww_live_test'
  delete process.env.WALLETWALLET_PRO_FEATURES
})

describe('getWalletWalletConfig', () => {
  it('enables Pro presentation by default', async () => {
    const { getWalletWalletConfig } = await import('./walletwallet-config')
    expect(getWalletWalletConfig().proFeatures).toBe(true)
  })

  it('disables Pro presentation when configured false', async () => {
    process.env.WALLETWALLET_PRO_FEATURES = 'false'
    const { getWalletWalletConfig } = await import('./walletwallet-config')
    expect(getWalletWalletConfig().proFeatures).toBe(false)
  })
})
