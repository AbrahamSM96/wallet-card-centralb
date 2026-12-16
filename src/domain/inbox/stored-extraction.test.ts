import { describe, expect, it } from 'vitest'

import { storedExtractionSchema } from './stored-extraction'

const stored = {
  address: null,
  confidence: 0.8,
  contactName: null,
  deliveryDate: null,
  deliveryTime: null,
  depositPesos: 100,
  fulfillment: null,
  isOrder: true,
  items: [],
  notes: null,
  summary: 'Pedido de prueba.',
}

describe('storedExtractionSchema', () => {
  it('reads drafts saved before deposit method and shipping existed', () => {
    const result = storedExtractionSchema.parse(stored)
    expect(result.depositMethod).toBeNull()
    expect(result.shippingPesos).toBeNull()
  })

  it('keeps deposit method and shipping when present', () => {
    const result = storedExtractionSchema.parse({
      ...stored,
      depositMethod: 'transfer',
      shippingPesos: 60,
    })
    expect(result).toMatchObject({
      depositMethod: 'transfer',
      shippingPesos: 60,
    })
  })
})
