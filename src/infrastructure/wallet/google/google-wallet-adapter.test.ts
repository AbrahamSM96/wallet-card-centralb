import type { WalletCard } from '@/domain/loyalty/wallet-provider'
import { describe, expect, it, vi } from 'vitest'

import type { GoogleWalletAuthClient } from './google-wallet-auth-client'
import type { GoogleWalletConfig } from './google-wallet-config'

const card: WalletCard = {
  accountName: 'Cliente Prueba',
  appleAuthToken: null,
  birthdayPromoActive: false,
  birthdayPromoText: 'Promo especial',
  cardId: 'card-id',
  firstRewardRedeemed: false,
  firstRewardText: '15% de descuento',
  platform: 'google',
  publicCode: 'CB-2345',
  referralUrl: 'https://example.com/r/CB-2345',
  rewardText: 'Brownie de regalo',
  stampCount: 7,
  stampsPerReward: 4,
  status: 'active',
  storeLatitude: 20.1167,
  storeLongitude: -98.7469,
  storeName: 'Central Brownies',
  storeRelevantText: 'Estás a unos pasos.',
}

describe('GoogleWalletAdapter', () => {
  it('patches an existing loyalty class before issuing', async () => {
    process.env.APP_URL = 'https://example.com'
    process.env.DATABASE_URL = 'postgres://example:example@localhost/example'
    process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-characters'
    const { GoogleWalletAdapter } = await import('./google-wallet-adapter')
    const requests: Array<{ body?: string; method: string; url: string }> = []
    const fetchImplementation = (
      input: string | URL | Request,
      init?: RequestInit
    ): Promise<Response> => {
      const url =
        typeof input === 'string'
          ? input
          : input instanceof URL
            ? input.href
            : input.url
      const method = init?.method ?? 'GET'
      requests.push({
        body: typeof init?.body === 'string' ? init.body : undefined,
        method,
        url,
      })
      if (url.includes('/loyaltyObject/') && method === 'GET') {
        return Promise.resolve(new Response('{}', { status: 404 }))
      }
      return Promise.resolve(new Response('{}', { status: 200 }))
    }
    const fetcher = fetchImplementation as unknown as typeof fetch
    const authClient = {
      getAccessToken: vi.fn().mockResolvedValue('access-token'),
      signSaveJwt: vi.fn().mockResolvedValue('signed-jwt'),
    } as unknown as GoogleWalletAuthClient
    const config: GoogleWalletConfig = {
      appUrl: 'https://example.com',
      classSuffix: 'loyalty',
      issuerId: 'issuer',
      logoUrl: 'https://example.com/brand/google-logo.png',
      serviceAccount: {
        client_email: 'wallet@example.iam.gserviceaccount.com',
        private_key: 'unused-test-key',
      },
    }
    const adapter = new GoogleWalletAdapter({
      authClient,
      config,
      fetcher,
    })

    await expect(adapter.issue(card)).resolves.toEqual({
      saveUrl: 'https://pay.google.com/gp/v/save/signed-jwt',
    })
    expect(requests).toContainEqual({
      body: expect.any(String),
      method: 'PATCH',
      url: 'https://walletobjects.googleapis.com/walletobjects/v1/loyaltyClass/issuer.loyalty',
    })
    await adapter.updateClass(card)
    const classPatches = requests.filter(
      (request) =>
        request.method === 'PATCH' && request.url.includes('/loyaltyClass/')
    )
    expect(classPatches).toHaveLength(2)
    for (const classPatch of classPatches) {
      expect(JSON.parse(classPatch.body ?? '{}')).toHaveProperty(
        'reviewStatus',
        'UNDER_REVIEW'
      )
    }

    await adapter.update(card)
    const objectPatch = requests.findLast(
      (request) =>
        request.method === 'PATCH' && request.url.includes('/loyaltyObject/')
    )
    expect(JSON.parse(objectPatch?.body ?? '{}')).not.toHaveProperty(
      'notifyPreference'
    )
  })

  it('sends UNDER_REVIEW when creating a missing class', async () => {
    const { GoogleWalletAdapter } = await import('./google-wallet-adapter')
    const requests: Array<{ body?: string; method: string; url: string }> = []
    const fetcher = vi.fn(
      (
        input: string | URL | Request,
        init?: RequestInit
      ): Promise<Response> => {
        const url =
          typeof input === 'string'
            ? input
            : input instanceof URL
              ? input.href
              : input.url
        const method = init?.method ?? 'GET'
        requests.push({
          body: typeof init?.body === 'string' ? init.body : undefined,
          method,
          url,
        })
        return Promise.resolve(
          new Response('{}', { status: method === 'GET' ? 404 : 200 })
        )
      }
    ) as unknown as typeof fetch
    const authClient = {
      getAccessToken: vi.fn().mockResolvedValue('access-token'),
      signSaveJwt: vi.fn().mockResolvedValue('signed-jwt'),
    } as unknown as GoogleWalletAuthClient
    const config: GoogleWalletConfig = {
      appUrl: 'https://example.com',
      classSuffix: 'loyalty',
      issuerId: 'issuer',
      logoUrl: 'https://example.com/brand/google-logo.png',
      serviceAccount: {
        client_email: 'wallet@example.iam.gserviceaccount.com',
        private_key: 'unused-test-key',
      },
    }

    await new GoogleWalletAdapter({ authClient, config, fetcher }).issue(card)

    const classPost = requests.find(
      (request) =>
        request.method === 'POST' && request.url.endsWith('/loyaltyClass')
    )
    expect(JSON.parse(classPost?.body ?? '{}')).toHaveProperty(
      'reviewStatus',
      'UNDER_REVIEW'
    )
  })
})
