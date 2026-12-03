import { describe, expect, it } from 'vitest'

import { preparationFormSchema, supplyFormSchema } from './schemas'

const supplyInput = {
  active: 'on',
  baseUnit: 'g',
  kind: 'ingredient',
  name: 'Harina',
  notes: '',
  purchasePrice: '28',
  purchaseQuantity: '1',
  purchaseUnit: 'kg',
}

describe('supplyFormSchema', () => {
  it('converts a purchase presentation into cents', () => {
    const parsed = supplyFormSchema.parse(supplyInput)

    expect(parsed.purchasePriceCents).toBe(2800)
    expect(parsed.purchaseQuantity).toBe(1)
    expect(parsed.notes).toBeNull()
  })

  it('rejects a purchase unit incompatible with the base unit', () => {
    expect(
      supplyFormSchema.safeParse({ ...supplyInput, purchaseUnit: 'l' }).success
    ).toBe(false)
  })

  it('rejects non-positive quantities and amounts above the cap', () => {
    expect(
      supplyFormSchema.safeParse({ ...supplyInput, purchaseQuantity: '0' })
        .success
    ).toBe(false)
    expect(
      supplyFormSchema.safeParse({
        ...supplyInput,
        purchasePrice: '1000001',
      }).success
    ).toBe(false)
  })
})

describe('preparationFormSchema', () => {
  const preparationInput = {
    active: 'on',
    items: [
      { quantity: '500', supplyId: '6f3e7c3e-4f0e-4d6f-8f47-4f1f7c3e4f0e' },
    ],
    name: 'Masa de brownie',
    notes: '',
    wastePercent: '5',
    yieldLabel: 'mini brownie',
    yieldQuantity: '48',
    yieldUnit: 'pc',
  }

  it('accepts a preparation with supplies', () => {
    const parsed = preparationFormSchema.parse(preparationInput)

    expect(parsed.wastePercent).toBe(5)
    expect(parsed.items[0]?.quantity).toBe(500)
  })

  it('requires at least one supply and rejects duplicates', () => {
    expect(
      preparationFormSchema.safeParse({ ...preparationInput, items: [] })
        .success
    ).toBe(false)
    expect(
      preparationFormSchema.safeParse({
        ...preparationInput,
        items: [...preparationInput.items, ...preparationInput.items],
      }).success
    ).toBe(false)
  })

  it('limits waste to ninety percent', () => {
    expect(
      preparationFormSchema.safeParse({
        ...preparationInput,
        wastePercent: '91',
      }).success
    ).toBe(false)
  })
})
