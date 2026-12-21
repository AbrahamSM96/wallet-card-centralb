import { describe, expect, it } from 'vitest'

import {
  calculateDraftTotals,
  centsToPesosInput,
  createCatalogLine,
  createCustomLine,
  emptyOrderDraft,
  linesWithoutCost,
  type OrderCatalogOption,
  parsePesosInput,
  parseQuantityInput,
  serializeDraftLines,
} from './order-form-model'

const brownies: OrderCatalogOption = {
  active: true,
  costCents: 4000,
  description: '16 minis',
  emoji: null,
  id: 'mini-brownies-16',
  name: 'Caja Mini Brownies 16 pzs',
  priceCents: 15_000,
}

describe('parsePesosInput', () => {
  it('parses up to two decimals and rejects anything else', () => {
    expect(parsePesosInput('120')).toBe(12_000)
    expect(parsePesosInput(' 99.5 ')).toBe(9950)
    expect(parsePesosInput('1.005')).toBeNull()
    expect(parsePesosInput('')).toBeNull()
    expect(parsePesosInput('abc')).toBeNull()
  })
})

describe('parseQuantityInput', () => {
  it('counts only whole numbers', () => {
    expect(parseQuantityInput('3')).toBe(3)
    expect(parseQuantityInput('2.5')).toBe(0)
    expect(parseQuantityInput('')).toBe(0)
  })
})

describe('centsToPesosInput', () => {
  it('drops empty decimals', () => {
    expect(centsToPesosInput(15_000)).toBe('150')
    expect(centsToPesosInput(15_050)).toBe('150.50')
  })
})

describe('serializeDraftLines', () => {
  it('sends catalog lines without name or cost', () => {
    const line = { ...createCatalogLine(brownies), quantity: '2' }
    expect(JSON.parse(serializeDraftLines([line]))).toEqual([
      { price: '', productId: 'mini-brownies-16', quantity: '2' },
    ])
  })

  it('sends custom lines with their attributes', () => {
    const line = {
      ...createCustomLine(),
      cost: '300',
      name: 'Pastel',
      price: '650',
    }
    line.attributes.servings = '20'
    line.attributes.flavor = 'Chocolate'
    const [payload] = JSON.parse(serializeDraftLines([line])) as Array<
      Record<string, unknown>
    >
    expect(payload).toEqual({
      attributes: {
        filling: '',
        flavor: 'Chocolate',
        notes: '',
        servings: '20',
        theme: '',
      },
      cost: '300',
      name: 'Pastel',
      price: '650',
      quantity: '1',
    })
  })
})

describe('linesWithoutCost', () => {
  it('names catalog lines without cost and filled custom lines without cost', () => {
    const lines = [
      createCatalogLine(brownies),
      createCatalogLine({ ...brownies, costCents: null, name: 'Galletas' }),
      { ...createCustomLine(), cost: '120', name: 'Pastel', price: '300' },
      { ...createCustomLine(), name: 'Galletas de 12cm', price: '25' },
      { ...createCustomLine(), name: 'Sin precio aún' },
      createCustomLine(),
    ]
    expect(linesWithoutCost(lines)).toEqual({
      catalog: ['Galletas'],
      custom: ['Galletas de 12cm'],
    })
  })
})

describe('calculateDraftTotals', () => {
  it('uses the catalog price and cost when the line has no override', () => {
    const draft = {
      ...emptyOrderDraft('2026-12-03'),
      lines: [{ ...createCatalogLine(brownies), quantity: '2' }],
    }
    const totals = calculateDraftTotals(draft)
    expect(totals.subtotalCents).toBe(30_000)
    expect(totals.totalCents).toBe(30_000)
    expect(totals.costCents).toBe(8000)
    expect(totals.profitCents).toBe(22_000)
  })

  it('applies an override price and keeps profit null when a cost is missing', () => {
    const draft = {
      ...emptyOrderDraft('2026-12-03'),
      lines: [
        { ...createCatalogLine(brownies), price: '100', quantity: '1' },
        { ...createCustomLine(), name: 'Pastel', price: '650' },
      ],
    }
    const totals = calculateDraftTotals(draft)
    expect(totals.subtotalCents).toBe(75_000)
    expect(totals.costCents).toBeNull()
    expect(totals.profitCents).toBeNull()
  })

  it('adds shipping, subtracts discount and shows the deposit as paid', () => {
    const draft = {
      ...emptyOrderDraft('2026-12-03'),
      depositAmount: '100',
      discount: '50',
      lines: [{ ...createCatalogLine(brownies), quantity: '1' }],
      shipping: '30',
    }
    const totals = calculateDraftTotals(draft)
    expect(totals.totalCents).toBe(15_000 + 3000 - 5000)
    expect(totals.paidCents).toBe(10_000)
    expect(totals.pendingCents).toBe(13_000 - 10_000)
  })

  it('counts payments already recorded on a saved order', () => {
    const draft = {
      ...emptyOrderDraft('2026-12-03'),
      lines: [{ ...createCatalogLine(brownies), quantity: '2' }],
      recordedPaidCents: 12_000,
    }
    const totals = calculateDraftTotals(draft)
    expect(totals.paidCents).toBe(12_000)
    expect(totals.pendingCents).toBe(30_000 - 12_000)
  })
})
