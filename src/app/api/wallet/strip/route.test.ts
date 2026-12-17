import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

import { GET } from './route'

describe('GET /api/wallet/strip', () => {
  it('returns 400 for invalid parameters', () => {
    const response = GET(
      new Request('https://example.com/api/wallet/strip?stamps=-1&perReward=4')
    )
    expect(response.status).toBe(400)
  })

  it('returns an immutable versioned image response', () => {
    const response = GET(
      new Request('https://example.com/api/wallet/strip?stamps=7&perReward=4')
    )
    expect(response.headers.get('cache-control')).toBe(
      'public, max-age=31536000, immutable'
    )
    expect(response.headers.get('content-type')).toContain('image/png')
  })

  it('keeps Google dimensions as the default', async () => {
    const response = GET(
      new Request('https://example.com/api/wallet/strip?stamps=3&perReward=4')
    )
    const metadata = await sharp(await response.arrayBuffer()).metadata()
    expect(metadata).toMatchObject({ height: 336, width: 1032 })
  })

  it('renders WalletWallet dimensions on request', async () => {
    const response = GET(
      new Request(
        'https://example.com/api/wallet/strip?stamps=3&perReward=4&size=walletwallet'
      )
    )
    const metadata = await sharp(await response.arrayBuffer()).metadata()
    expect(metadata).toMatchObject({ height: 360, width: 1080 })
  })
})
