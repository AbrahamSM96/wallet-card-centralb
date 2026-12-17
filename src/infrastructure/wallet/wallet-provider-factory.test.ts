import { beforeEach, describe, expect, it, vi } from 'vitest'

const card = {
  accountName: 'Test',
  appleAuthToken: null,
  birthdayPromoActive: false,
  birthdayPromoText: 'Promo de cumpleaños',
  cardId: 'card',
  firstRewardRedeemed: false,
  firstRewardText: '15% de descuento',
  platform: 'apple' as const,
  publicCode: 'CB-2345',
  referralUrl: 'https://example.com/r/CB-2345',
  rewardText: 'Reward',
  stampCount: 1,
  stampsPerReward: 4,
  status: 'active' as const,
  storeLatitude: 20,
  storeLongitude: -98,
  storeName: 'Central Brownies',
  storeRelevantText: 'Cerca de la tienda',
}

/** Resets environment-dependent modules before each provider selection. */
beforeEach(() => {
  vi.resetModules()
  process.env.APP_URL = 'https://example.com'
  process.env.DATABASE_URL = 'postgres://example:example@localhost/example'
  process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-characters'
  delete process.env.APPLE_APNS_KEY_BASE64
  delete process.env.APPLE_APNS_KEY_ID
  delete process.env.APPLE_PASS_CERT_BASE64
  delete process.env.APPLE_PASS_KEY_BASE64
  delete process.env.APPLE_PASS_TYPE_ID
  delete process.env.APPLE_TEAM_ID
  delete process.env.APPLE_WALLET_PROVIDER
  delete process.env.APPLE_WWDR_CERT_BASE64
  delete process.env.GOOGLE_WALLET_CLASS_SUFFIX
  delete process.env.GOOGLE_WALLET_ISSUER_ID
  delete process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64
  delete process.env.WALLETWALLET_API_KEY
})

describe('WalletProviderFactory', () => {
  it('returns the Google adapter for the google platform', async () => {
    const { GoogleWalletAdapter } =
      await import('./google/google-wallet-adapter')
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    expect(WalletProviderFactory.for('google')).toBeInstanceOf(
      GoogleWalletAdapter
    )
  })

  it('returns the native Apple adapter when WalletWallet is absent', async () => {
    const { AppleWalletAdapter } = await import('./apple/apple-wallet-adapter')
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    expect(WalletProviderFactory.appleProvider()).toBe('native')
    expect(WalletProviderFactory.for('apple')).toBeInstanceOf(
      AppleWalletAdapter
    )
  })

  it('prefers WalletWallet when its key exists', async () => {
    process.env.WALLETWALLET_API_KEY = 'ww_live_test'
    const { WalletWalletAdapter } =
      await import('./walletwallet/walletwallet-wallet-adapter')
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    expect(WalletProviderFactory.appleProvider()).toBe('walletwallet')
    expect(WalletProviderFactory.for('apple')).toBeInstanceOf(
      WalletWalletAdapter
    )
  })

  it('honors an explicit native provider even with a WalletWallet key', async () => {
    process.env.APPLE_WALLET_PROVIDER = 'native'
    process.env.WALLETWALLET_API_KEY = 'ww_live_test'
    const { AppleWalletAdapter } = await import('./apple/apple-wallet-adapter')
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    expect(WalletProviderFactory.for('apple')).toBeInstanceOf(
      AppleWalletAdapter
    )
  })

  it('fails clearly when WalletWallet is explicit but the key is missing', async () => {
    process.env.APPLE_WALLET_PROVIDER = 'walletwallet'
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    expect(() => WalletProviderFactory.for('apple')).toThrow(
      'WalletWallet is not configured'
    )
  })

  it('fails clearly when Google Wallet credentials are missing', async () => {
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    await expect(
      WalletProviderFactory.for('google').update({
        ...card,
        platform: 'google',
      })
    ).rejects.toThrow('Google Wallet is not configured')
  })

  it('fails clearly when native Apple credentials are missing', async () => {
    const { WalletProviderFactory } = await import('./wallet-provider-factory')
    await expect(
      WalletProviderFactory.for('apple').issue({
        ...card,
        appleAuthToken: 'apple-token',
      })
    ).rejects.toThrow('Apple Wallet is not configured')
  })
})
