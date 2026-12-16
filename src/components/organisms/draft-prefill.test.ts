import type { OrderExtraction } from '@/domain/inbox/types'
import type { DraftDetail } from '@/domain/inbox/views'
import { describe, expect, it } from 'vitest'

import { buildDraftPrefill } from './draft-prefill'
import type { OrderCatalogOption } from './order-form-model'

const TODAY = '2026-12-15'

// Fictional data only: no real customers, phones or messages.
const CATALOG: OrderCatalogOption[] = [
  {
    active: true,
    costCents: 4000,
    description: '16 minis',
    emoji: null,
    id: 'mini-brownies-16',
    name: 'Caja Mini Brownies 16 pzs',
    priceCents: 15_000,
  },
  {
    active: false,
    costCents: null,
    description: 'Ya no se vende',
    emoji: null,
    id: 'brownie-retirado',
    name: 'Brownie retirado',
    priceCents: 3000,
  },
]

/**
 * Builds an extraction with sensible defaults for one test.
 *
 * @param overrides - Fields to change.
 */
function extraction(overrides: Partial<OrderExtraction> = {}): OrderExtraction {
  return {
    address: null,
    confidence: 0.9,
    contactName: null,
    deliveryDate: null,
    deliveryTime: null,
    depositMethod: null,
    depositPesos: null,
    fulfillment: null,
    isOrder: true,
    items: [],
    notes: null,
    shippingPesos: null,
    summary: 'Pedido de prueba.',
    ...overrides,
  }
}

/**
 * Builds a pending draft with a fictional conversation.
 *
 * @param overrides - Draft fields to change.
 * @param conversation - Conversation fields to change.
 */
function draft(
  overrides: Partial<DraftDetail> = {},
  conversation: Partial<DraftDetail['conversation']> = {}
): DraftDetail {
  return {
    confidence: 0.9,
    conversation: {
      channel: 'whatsapp',
      contactName: 'Contacto de prueba',
      contactPhone: '+52 55 0000 0000',
      customerId: null,
      customerName: null,
      id: '11111111-1111-4111-8111-111111111111',
      ...conversation,
    },
    createdAt: new Date('2026-12-15T12:00:00.000Z'),
    extraction: extraction(),
    id: '22222222-2222-4222-8222-222222222222',
    messagesFrom: new Date('2026-12-15T11:00:00.000Z'),
    messagesThrough: new Date('2026-12-15T11:30:00.000Z'),
    model: 'test-model',
    orderId: null,
    resolvedAt: null,
    status: 'pending',
    summary: 'Pedido de prueba.',
    updatedAt: new Date('2026-12-15T12:00:00.000Z'),
    ...overrides,
  }
}

describe('buildDraftPrefill', () => {
  it('returns null when the stored extraction is unreadable', () => {
    expect(
      buildDraftPrefill({
        catalog: CATALOG,
        draft: draft({ extraction: null }),
        today: TODAY,
      })
    ).toBeNull()
  })

  it('uses catalog data for active products and ignores the model price', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({
        extraction: extraction({
          items: [
            {
              attributes: null,
              name: 'Minis',
              productId: 'mini-brownies-16',
              quantity: 2,
              unitPricePesos: 1,
            },
          ],
        }),
      }),
      today: TODAY,
    })
    expect(result?.lines).toHaveLength(1)
    const [line] = result?.lines ?? []
    expect(line).toMatchObject({
      kind: 'catalog',
      name: 'Caja Mini Brownies 16 pzs',
      price: '',
      productId: 'mini-brownies-16',
      quantity: '2',
    })
  })

  it('turns inactive or unknown products into custom lines', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({
        extraction: extraction({
          items: [
            {
              attributes: null,
              name: 'Brownie retirado',
              productId: 'brownie-retirado',
              quantity: 1,
              unitPricePesos: 30,
            },
            {
              attributes: null,
              name: 'Galleta',
              productId: 'no-existe',
              quantity: 3,
              unitPricePesos: null,
            },
          ],
        }),
      }),
      today: TODAY,
    })
    const [first, second] = result?.lines ?? []
    expect(first).toMatchObject({
      kind: 'custom',
      name: 'Brownie retirado',
      price: '30',
      productId: null,
      quantity: '1',
    })
    expect(second).toMatchObject({
      kind: 'custom',
      name: 'Galleta',
      price: '',
      quantity: '3',
    })
  })

  it('maps custom attributes and keeps prices in pesos', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({
        extraction: extraction({
          items: [
            {
              attributes: {
                filling: 'cajeta',
                flavor: 'chocolate',
                servings: 20,
                theme: 'dinosaurios',
              },
              name: 'Pastel personalizado',
              productId: null,
              quantity: 1,
              unitPricePesos: 950,
            },
          ],
        }),
      }),
      today: TODAY,
    })
    expect(result?.lines[0]).toMatchObject({
      attributes: {
        filling: 'cajeta',
        flavor: 'chocolate',
        notes: '',
        servings: '20',
        theme: 'dinosaurios',
      },
      kind: 'custom',
      name: 'Pastel personalizado',
      price: '950',
    })
  })

  it('moves catalog attributes into the notes, after the model notes', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({
        extraction: extraction({
          items: [
            {
              attributes: { flavor: 'nuez' },
              name: 'Minis',
              productId: 'mini-brownies-16',
              quantity: 1,
              unitPricePesos: null,
            },
          ],
          notes: 'Entregar temprano.',
        }),
      }),
      today: TODAY,
    })
    expect(result?.notes).toBe(
      'Entregar temprano.\nDetalles de la bandeja:\n- Caja Mini Brownies 16 pzs: sabor nuez'
    )
  })

  it('caps long model text to the form limits', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({
        extraction: extraction({
          address: 'a'.repeat(400),
          contactName: 'n'.repeat(200),
          notes: 'x'.repeat(2500),
        }),
      }),
      today: TODAY,
    })
    expect(result?.address).toHaveLength(300)
    expect(result?.contactName).toHaveLength(120)
    expect(result?.notes).toHaveLength(2000)
  })

  it('uses the model delivery date only when it is a real calendar date', () => {
    const valid = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ deliveryDate: '2026-12-20' }) }),
      today: TODAY,
    })
    expect(valid?.deliveryDate).toBe('2026-12-20')

    const impossible = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ deliveryDate: '2026-02-30' }) }),
      today: TODAY,
    })
    expect(impossible?.deliveryDate).toBe(TODAY)

    const missing = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft(),
      today: TODAY,
    })
    expect(missing?.deliveryDate).toBe(TODAY)
  })

  it('keeps the time only in HH:MM form', () => {
    const ok = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ deliveryTime: '16:30' }) }),
      today: TODAY,
    })
    expect(ok?.deliveryTime).toBe('16:30')

    const freeText = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ deliveryTime: 'tarde' }) }),
      today: TODAY,
    })
    expect(freeText?.deliveryTime).toBe('')
  })

  it('prefills the deposit in pesos without a method, and starts as a quote', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ depositPesos: 300 }) }),
      today: TODAY,
    })
    expect(result).toMatchObject({
      depositAmount: '300',
      depositMethod: '',
      status: 'quote',
    })
  })

  it('prefills the deposit method the model detected', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({
        extraction: extraction({
          depositMethod: 'transfer',
          depositPesos: 100,
        }),
      }),
      today: TODAY,
    })
    expect(result).toMatchObject({
      depositAmount: '100',
      depositMethod: 'transfer',
    })
  })

  it('ignores a deposit method without a deposit amount', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ depositMethod: 'cash' }) }),
      today: TODAY,
    })
    expect(result).toMatchObject({ depositAmount: '', depositMethod: '' })
  })

  it('prefills the shipping charge and assumes delivery when unknown', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft({ extraction: extraction({ shippingPesos: 60 }) }),
      today: TODAY,
    })
    expect(result).toMatchObject({
      fulfillment: 'delivery',
      shipping: '60',
      shippingCost: '',
    })
  })

  it('uses the linked customer and leaves name and phone to it', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft(
        {},
        {
          customerId: '33333333-3333-4333-8333-333333333333',
          customerName: 'Cliente de prueba',
        }
      ),
      today: TODAY,
    })
    expect(result).toMatchObject({
      contactName: '',
      contactPhone: '',
      customer: {
        hasActiveCard: null,
        id: '33333333-3333-4333-8333-333333333333',
        name: 'Cliente de prueba',
        phone: '+52 55 0000 0000',
      },
    })
  })

  it('falls back to the conversation contact when there is no customer', () => {
    const result = buildDraftPrefill({
      catalog: CATALOG,
      draft: draft(),
      today: TODAY,
    })
    expect(result).toMatchObject({
      channel: 'whatsapp',
      contactName: 'Contacto de prueba',
      contactPhone: '+52 55 0000 0000',
      customer: null,
      fulfillment: 'pickup',
    })
  })
})
