import type { Product } from '@/domain/catalog/product'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const { listProductsMock } = vi.hoisted(() => ({
  listProductsMock: vi.fn(),
}))

vi.mock('@/config/env', () => ({
  env: {
    PUBLIC_API_ALLOWED_ORIGINS: ['https://menu.example'],
  },
}))

vi.mock('@/infrastructure/db/products', () => ({
  listProducts: listProductsMock,
}))

vi.mock('next/cache', () => ({
  unstable_cache: (callback: () => Promise<unknown>) => callback,
}))

import { GET, OPTIONS } from './route'

const baseProduct: Product = {
  active: true,
  category: 'brownies',
  costCents: 5000,
  createdAt: new Date('2026-12-03T10:00:00.000Z'),
  description: '16 mini brownies con toppings a elegir',
  emoji: '🍫',
  featured: true,
  fromColor: '#3d1f0d',
  id: 'mini-brownies-16',
  name: 'Caja Mini Brownies 16 pzs',
  priceCents: 15000,
  sortOrder: 1,
  toColor: '#6b3a22',
  updatedAt: new Date('2026-12-03T18:00:00.000Z'),
}

describe('GET /api/public/products', () => {
  beforeEach(() => {
    listProductsMock.mockResolvedValue([
      { ...baseProduct, id: 'later', sortOrder: 2 },
      { ...baseProduct, active: false, id: 'inactive', sortOrder: 0 },
      baseProduct,
    ])
  })

  it('returns only active products in menu order without costs', async () => {
    const response = await GET(
      new Request('https://example.com/api/public/products')
    )
    const payload = (await response.json()) as {
      products: Array<Record<string, unknown>>
      updatedAt: string
    }

    expect(response.status).toBe(200)
    expect(payload.products.map((product) => product.id)).toEqual([
      'mini-brownies-16',
      'later',
    ])
    expect(JSON.stringify(payload)).not.toContain('cost')
    expect(payload.updatedAt).toBe('2026-12-03T18:00:00.000Z')
    expect(response.headers.get('Cache-Control')).toBe(
      'public, s-maxage=300, stale-while-revalidate=86400'
    )
  })

  it('allows configured origins and omits the header for others', async () => {
    const allowed = await GET(
      new Request('https://example.com/api/public/products', {
        headers: { Origin: 'https://menu.example' },
      })
    )
    const denied = await GET(
      new Request('https://example.com/api/public/products', {
        headers: { Origin: 'https://evil.example' },
      })
    )

    expect(allowed.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://menu.example'
    )
    expect(denied.headers.get('Access-Control-Allow-Origin')).toBeNull()
    expect(denied.headers.get('Vary')).toBe('Origin')
  })

  it('answers preflight requests for allowed origins', async () => {
    const response = await OPTIONS(
      new Request('https://example.com/api/public/products', {
        headers: { Origin: 'https://menu.example' },
        method: 'OPTIONS',
      })
    )

    expect(response.status).toBe(204)
    expect(response.headers.get('Access-Control-Allow-Origin')).toBe(
      'https://menu.example'
    )
    expect(response.headers.get('Access-Control-Allow-Methods')).toBe(
      'GET, OPTIONS'
    )
  })
})
