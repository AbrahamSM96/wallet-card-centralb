import { describe, expect, it } from 'vitest'

import { InboxError } from './errors'
import { parseExtraction, stripThinking } from './extraction'
import type { CatalogEntry } from './types'

const catalog: CatalogEntry[] = [
  { id: 'caja-mini', name: 'Caja Mini', priceCents: 18_000 },
]

const valid = {
  address: null,
  confidence: 0.9,
  contactName: 'Ana',
  deliveryDate: '2026-12-24',
  deliveryTime: '16:00',
  depositMethod: 'transfer',
  depositPesos: 100,
  fulfillment: 'pickup',
  isOrder: true,
  items: [
    { name: 'Caja Mini', productId: 'caja-mini', quantity: 2 },
    {
      name: 'Pastel',
      productId: 'inventado',
      quantity: 1,
      unitPricePesos: 950,
    },
  ],
  notes: null,
  shippingPesos: 60,
  summary: 'Dos cajas y un pastel.',
}

describe('stripThinking', () => {
  it('removes think blocks', () => {
    expect(stripThinking('<think>a\nb</think>\n{"x":1}')).toBe('{"x":1}')
  })
})

describe('parseExtraction', () => {
  it('parses valid output and turns unknown productIds into custom lines', () => {
    const result = parseExtraction(JSON.stringify(valid), catalog)
    expect(result.items[0]).toMatchObject({
      name: 'Caja Mini',
      productId: 'caja-mini',
      unitPricePesos: null,
    })
    expect(result.items[1]).toMatchObject({
      name: 'Pastel',
      productId: null,
      unitPricePesos: 950,
    })
    expect(result.deliveryDate).toBe('2026-12-24')
  })

  it('accepts thinking and code fences around the JSON', () => {
    const content = `<think>hmm</think>\n\`\`\`json\n${JSON.stringify(valid)}\n\`\`\``
    expect(parseExtraction(content, catalog).isOrder).toBe(true)
  })

  it('rejects broken JSON and missing required fields', () => {
    expect(() => parseExtraction('{"isOrder": tr', catalog)).toThrow(InboxError)
    expect(() => parseExtraction('{"isOrder": true}', catalog)).toThrow(
      InboxError
    )
    expect(() => parseExtraction('[]', catalog)).toThrow(InboxError)
  })

  it('nulls invalid optional fields instead of failing', () => {
    const result = parseExtraction(
      JSON.stringify({
        ...valid,
        deliveryDate: '2026-02-30',
        deliveryTime: 'a las cuatro',
        depositMethod: 'bitcoin',
        depositPesos: -5,
        fulfillment: 'teleport',
        shippingPesos: 'sesenta',
      }),
      catalog
    )
    expect(result).toMatchObject({
      deliveryDate: null,
      deliveryTime: null,
      depositMethod: null,
      depositPesos: null,
      fulfillment: null,
      shippingPesos: null,
    })
  })

  it('drops invalid lines and accepts missing optionals', () => {
    const result = parseExtraction(
      JSON.stringify({
        confidence: 0.6,
        isOrder: true,
        items: [
          { name: '', quantity: 1 },
          { name: 'Galletas', quantity: 0 },
          5,
        ],
        summary: 'x',
      }),
      catalog
    )
    expect(result.items).toEqual([])
    expect(result.address).toBeNull()
    expect(result.depositMethod).toBeNull()
    expect(result.shippingPesos).toBeNull()
  })
})
