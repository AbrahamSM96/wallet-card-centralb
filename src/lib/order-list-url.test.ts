import { describe, expect, it } from 'vitest'

import { buildOrderListQuery } from './order-list-url'

describe('buildOrderListQuery', () => {
  it('sets, replaces and clears params', () => {
    const current = new URLSearchParams('estado=quote&q=ana')
    expect(buildOrderListQuery(current, { estado: 'confirmed' })).toBe(
      'estado=confirmed&q=ana'
    )
    expect(buildOrderListQuery(current, { q: null })).toBe('estado=quote')
    expect(buildOrderListQuery(current, { q: '' })).toBe('estado=quote')
  })

  it('drops the default pending status from the URL', () => {
    const current = new URLSearchParams('estado=quote')
    expect(buildOrderListQuery(current, { estado: 'pending' })).toBe('')
  })

  it('keeps params that the patch does not mention', () => {
    const current = new URLSearchParams('canal=whatsapp&desde=2026-12-03')
    expect(buildOrderListQuery(current, { hasta: '2026-12-06' })).toBe(
      'canal=whatsapp&desde=2026-12-03&hasta=2026-12-06'
    )
  })
})
