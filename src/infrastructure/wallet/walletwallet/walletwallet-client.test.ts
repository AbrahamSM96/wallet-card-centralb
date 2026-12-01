import { describe, expect, it, vi } from 'vitest'

import { WalletWalletClient } from './walletwallet-client'
import type { WalletWalletConfig } from './walletwallet-config'
import type { WalletWalletPassBody } from './walletwallet-pass-builder'

const config: WalletWalletConfig = {
  apiBaseUrl: 'https://api.walletwallet.test',
  apiKey: 'ww_live_test_secret_key',
  appUrl: 'https://example.com',
  proFeatures: true,
}

const body: WalletWalletPassBody = {
  backFields: [],
  barcodeAltText: 'CB-2345',
  barcodeFormat: 'QR',
  barcodeValue: 'CB-2345',
  colorPreset: 'dark',
  description: 'Tarjeta de lealtad',
  headerFields: [{ label: 'SELLOS', value: '1/8' }],
  logoText: 'Central Brownies',
  organizationName: 'Central Brownies',
  primaryFields: [{ value: '●○○○○○○🎁' }],
  secondaryFields: [],
  sharingProhibited: true,
}

/**
 * Creates a fake fetch that resolves with one response.
 *
 * @param response - Response returned by every call.
 */
function fakeFetch(response: Response) {
  return vi.fn((_input: string | URL | Request, _init?: RequestInit) =>
    Promise.resolve(response)
  ) as unknown as typeof fetch
}

describe('WalletWalletClient', () => {
  it('creates a pass, decodes applePass, and authenticates with Bearer', async () => {
    const fetcher = fakeFetch(
      new Response(
        JSON.stringify({
          applePass: Buffer.from('PK-test').toString('base64'),
          serialNumber: 'serial-1',
        }),
        { status: 200 }
      )
    )
    const client = new WalletWalletClient(config, fetcher)
    const result = await client.createPass(body)

    expect(result.serialNumber).toBe('serial-1')
    expect(Buffer.from(result.passData).toString()).toBe('PK-test')
    const [url, init] = vi.mocked(fetcher).mock.calls[0] ?? []
    expect(url).toBe('https://api.walletwallet.test/api/passes')
    expect(init?.method).toBe('POST')
    expect(new Headers(init?.headers).get('Authorization')).toBe(
      'Bearer ww_live_test_secret_key'
    )
  })

  it('updates and deletes by serial', async () => {
    const fetcher = vi.fn(() =>
      Promise.resolve(
        new Response(JSON.stringify({ unchanged: true }), { status: 200 })
      )
    ) as unknown as typeof fetch
    const client = new WalletWalletClient(config, fetcher)
    await client.updatePass('serial-1', body)
    await client.deletePass('serial-1')

    const [updateUrl, updateInit] = vi.mocked(fetcher).mock.calls[0] ?? []
    const [deleteUrl, deleteInit] = vi.mocked(fetcher).mock.calls[1] ?? []
    expect(updateUrl).toBe('https://api.walletwallet.test/api/passes/serial-1')
    expect(updateInit?.method).toBe('PUT')
    expect(deleteUrl).toBe('https://api.walletwallet.test/api/passes/serial-1')
    expect(deleteInit?.method).toBe('DELETE')
  })

  it('downloads an existing public pkpass without the API key', async () => {
    const fetcher = fakeFetch(
      new Response(new Uint8Array([80, 75]), {
        headers: { 'Content-Type': 'application/vnd.apple.pkpass' },
        status: 200,
      })
    )
    const client = new WalletWalletClient(config, fetcher)
    const bytes = await client.downloadPass('serial-1')

    expect([...bytes]).toEqual([80, 75])
    const [url, init] = vi.mocked(fetcher).mock.calls[0] ?? []
    expect(url).toBe('https://api.walletwallet.test/p/serial-1/apple.pkpass')
    expect(init?.headers).toBeUndefined()
  })

  it('turns 429 into a quota error with resetDate', async () => {
    const fetcher = fakeFetch(
      new Response(
        JSON.stringify({
          error: 'Monthly quota exceeded',
          resetDate: '2027-01-01',
        }),
        { status: 429 }
      )
    )
    const client = new WalletWalletClient(config, fetcher)

    await expect(client.createPass(body)).rejects.toMatchObject({
      name: 'WalletWalletQuotaError',
      resetDate: '2027-01-01',
      status: 429,
    })
  })

  it('truncates errors without leaking the API key', async () => {
    const fetcher = fakeFetch(new Response('x'.repeat(500), { status: 401 }))
    const client = new WalletWalletClient(config, fetcher)

    const error = await client.createPass(body).catch((value) => value)
    expect(error).toBeInstanceOf(Error)
    expect(error.message).not.toContain(config.apiKey)
    expect(error.message.length).toBeLessThanOrEqual(322)
  })
})
