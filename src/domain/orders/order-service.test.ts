import { LoyaltyError } from '@/domain/loyalty/errors'
import { describe, expect, it } from 'vitest'

import type { CreateOrderInput, OrderWriteInput } from './order'
import { formatOrderNumber } from './order'
import { OrderService, type OrderStampPort } from './order-service'
import type {
  NewOrder,
  NewOrderItem,
  NewOrderPayment,
  OrderCustomer,
  OrderRepositories,
  OrderUnitOfWork,
  ProductSnapshot,
} from './repositories'
import type { OrderItem, OrderPayment, OrderWithRelations } from './types'

type FakeState = {
  cards: Map<string, string>
  customers: OrderCustomer[]
  orders: Map<string, OrderWithRelations>
  sequence: number
  snapshots: Map<string, ProductSnapshot>
}

const NOW = new Date('2026-12-03T18:00:00Z')

const writeInput: OrderWriteInput = {
  address: null,
  channel: 'whatsapp',
  contactName: 'Ana',
  contactPhone: '771 123 4567',
  customerId: null,
  deliveryDate: '2026-12-24',
  deliveryTime: null,
  discountCents: 0,
  fulfillment: 'pickup',
  items: [
    {
      attributes: null,
      name: null,
      productId: 'mini-brownies-16',
      quantity: 2,
      unitCostCents: null,
      unitPriceCents: null,
    },
  ],
  notes: null,
  shippingChargedCents: 0,
  shippingCostCents: 0,
  zone: null,
}

const createInput: CreateOrderInput = {
  ...writeInput,
  initialPayment: null,
  sourceText: null,
  status: 'quote',
}

describe('OrderService.createOrder', () => {
  it('snapshots catalog name, price and cost and numbers the order', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(createInput, 'admin')
    const order = state.orders.get(result.id)

    expect(result.orderNumber).toBe(formatOrderNumber(1))
    expect(order?.items[0]).toMatchObject({
      name: 'Caja Mini Brownies 16 pzs',
      quantity: 2,
      unitCostCents: 5000,
      unitPriceCents: 15_000,
    })
  })

  it('lets the price be overridden but never the cost', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(
      {
        ...createInput,
        items: [
          {
            ...writeInput.items[0],
            unitCostCents: 1,
            unitPriceCents: 12_000,
          },
        ],
      },
      'admin'
    )

    expect(state.orders.get(result.id)?.items[0]).toMatchObject({
      unitCostCents: 5000,
      unitPriceCents: 12_000,
    })
  })

  it('stores a custom line with its own cost and attributes', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(
      {
        ...createInput,
        items: [
          {
            attributes: { servings: 20 },
            name: 'Pastel',
            productId: null,
            quantity: 1,
            unitCostCents: null,
            unitPriceCents: 65_000,
          },
        ],
      },
      'admin'
    )

    expect(state.orders.get(result.id)?.items[0]).toMatchObject({
      attributes: { servings: 20 },
      name: 'Pastel',
      productId: null,
      unitCostCents: null,
    })
  })

  it('rejects unknown and inactive products', async () => {
    const { service, state } = createScenario()
    state.snapshots.set('old', {
      active: false,
      costCents: null,
      id: 'old',
      name: 'Viejo',
      priceCents: 100,
    })

    await expect(
      service.createOrder(
        {
          ...createInput,
          items: [{ ...writeInput.items[0], productId: 'missing' }],
        },
        'admin'
      )
    ).rejects.toMatchObject({ code: 'PRODUCT_NOT_FOUND' })
    await expect(
      service.createOrder(
        {
          ...createInput,
          items: [{ ...writeInput.items[0], productId: 'old' }],
        },
        'admin'
      )
    ).rejects.toMatchObject({ code: 'PRODUCT_INACTIVE' })
    expect(state.orders.size).toBe(0)
  })

  it('rejects a discount larger than the subtotal', async () => {
    const { service } = createScenario()

    await expect(
      service.createOrder({ ...createInput, discountCents: 30_001 }, 'admin')
    ).rejects.toMatchObject({ code: 'DISCOUNT_EXCEEDS_SUBTOTAL' })
  })

  it('links an unknown customer id as an error', async () => {
    const { service } = createScenario()

    await expect(
      service.createOrder({ ...createInput, customerId: 'nope' }, 'admin')
    ).rejects.toMatchObject({ code: 'CUSTOMER_NOT_FOUND' })
  })

  it('auto-links a customer by normalized phone when none was chosen', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(
      { ...createInput, contactPhone: '+52 (771) 123-4567' },
      'admin'
    )

    expect(state.orders.get(result.id)?.customerId).toBe('customer-1')
  })

  it('keeps the chosen customer instead of the phone match', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(
      { ...createInput, customerId: 'customer-2' },
      'admin'
    )

    expect(state.orders.get(result.id)?.customerId).toBe('customer-2')
  })

  it('records the initial payment', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(
      {
        ...createInput,
        initialPayment: {
          amountCents: 5000,
          kind: 'deposit',
          method: 'cash',
          paidAt: null,
        },
        status: 'confirmed',
      },
      'admin'
    )
    const order = state.orders.get(result.id)

    expect(order?.payments).toHaveLength(1)
    expect(order?.confirmedAt).toEqual(NOW)
  })

  it('does not stamp when created as delivered', async () => {
    const { calls, service, state } = createScenario()

    const result = await service.createOrder(
      { ...createInput, customerId: 'customer-1', status: 'delivered' },
      'admin'
    )

    expect(calls.stamps).toHaveLength(0)
    expect(state.orders.get(result.id)).toMatchObject({
      deliveredAt: NOW,
      stampedAt: null,
      status: 'delivered',
    })
  })
})

describe('OrderService.updateOrder', () => {
  it('replaces lines and keeps the snapshot of lines already in the order', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')
    state.snapshots.set('mini-brownies-16', {
      active: true,
      costCents: 9000,
      id: 'mini-brownies-16',
      name: 'Renombrado',
      priceCents: 20_000,
    })

    await service.updateOrder(id, {
      ...writeInput,
      items: [
        { ...writeInput.items[0], quantity: 3 },
        {
          ...writeInput.items[0],
          productId: 'cheesecake',
        },
      ],
    })
    const items = state.orders.get(id)?.items ?? []

    expect(items[0]).toMatchObject({
      name: 'Caja Mini Brownies 16 pzs',
      quantity: 3,
      unitCostCents: 5000,
      unitPriceCents: 15_000,
    })
    expect(items[1]).toMatchObject({
      name: 'Cheesecake',
      unitPriceCents: 40_000,
    })
  })

  it('rejects edits on final states and unknown orders', async () => {
    const { service } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, status: 'delivered' },
      'admin'
    )

    await expect(service.updateOrder(id, writeInput)).rejects.toMatchObject({
      code: 'ORDER_NOT_EDITABLE',
    })
    await expect(
      service.updateOrder('missing', writeInput)
    ).rejects.toMatchObject({ code: 'ORDER_NOT_FOUND' })
  })
})

describe('OrderService.updateItemCost', () => {
  it('overwrites the saved cost, also on delivered orders', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, status: 'delivered' },
      'admin'
    )
    const itemId = state.orders.get(id)?.items[0]?.id ?? ''

    await service.updateItemCost({
      itemId,
      orderId: id,
      unitCostCents: 7250,
    })

    expect(state.orders.get(id)?.items[0]?.unitCostCents).toBe(7250)
  })

  it('clears the cost with null', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')
    const itemId = state.orders.get(id)?.items[0]?.id ?? ''

    await service.updateItemCost({ itemId, orderId: id, unitCostCents: null })

    expect(state.orders.get(id)?.items[0]?.unitCostCents).toBeNull()
  })

  it('rejects cancelled orders, unknown orders and unknown lines', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')
    const itemId = state.orders.get(id)?.items[0]?.id ?? ''

    await expect(
      service.updateItemCost({
        itemId: 'missing',
        orderId: id,
        unitCostCents: 100,
      })
    ).rejects.toMatchObject({ code: 'ITEM_NOT_FOUND' })
    await expect(
      service.updateItemCost({
        itemId,
        orderId: 'missing',
        unitCostCents: 100,
      })
    ).rejects.toMatchObject({ code: 'ORDER_NOT_FOUND' })

    await service.changeStatus(id, 'cancelled')
    await expect(
      service.updateItemCost({ itemId, orderId: id, unitCostCents: 100 })
    ).rejects.toMatchObject({ code: 'ORDER_CANCELLED' })
    expect(state.orders.get(id)?.items[0]?.unitCostCents).toBe(5000)
  })

  it('keeps an edited cost when the order is saved again', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')
    const itemId = state.orders.get(id)?.items[0]?.id ?? ''
    await service.updateItemCost({ itemId, orderId: id, unitCostCents: 7250 })

    await service.updateOrder(id, writeInput)

    expect(state.orders.get(id)?.items[0]?.unitCostCents).toBe(7250)
  })
})

describe('OrderService.changeStatus', () => {
  it('walks quote to confirmed to delivered without stamping', async () => {
    const { calls, service, state } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, customerId: 'customer-1' },
      'admin'
    )

    await service.changeStatus(id, 'confirmed')
    await service.changeStatus(id, 'delivered')

    expect(calls.stamps).toHaveLength(0)
    expect(state.orders.get(id)).toMatchObject({
      confirmedAt: NOW,
      deliveredAt: NOW,
      stampedAt: null,
      status: 'delivered',
    })
  })

  it('creates a draft customer when confirming an order with a new phone', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, contactName: ' Marta ', contactPhone: '771 555 0000' },
      'admin'
    )
    expect(state.orders.get(id)?.customerId).toBeNull()

    const result = await service.changeStatus(id, 'confirmed')

    expect(result.customerId).toBe('draft-+527715550000')
    expect(state.orders.get(id)?.customerId).toBe('draft-+527715550000')
    expect(state.customers.at(-1)).toMatchObject({
      name: 'Marta',
      phone: '+527715550000',
    })
  })

  it('links the existing customer instead of creating a draft', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, contactPhone: '7711234567', customerId: null },
      'admin'
    )
    state.orders.get(id)!.customerId = null

    await service.changeStatus(id, 'confirmed')

    expect(state.orders.get(id)?.customerId).toBe('customer-1')
    expect(state.customers).toHaveLength(2)
  })

  it('does not create a customer without a valid Mexican phone', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, contactPhone: '12345' },
      'admin'
    )

    await service.changeStatus(id, 'confirmed')

    expect(state.orders.get(id)?.customerId).toBeNull()
    expect(state.customers).toHaveLength(2)
  })

  it('creates the draft when the order is created already confirmed', async () => {
    const { service } = createScenario()

    const result = await service.createOrder(
      { ...createInput, contactPhone: '+52 771 555 0000', status: 'confirmed' },
      'admin'
    )

    expect(result.customerId).toBe('draft-+527715550000')
  })

  it('keeps quotes without customer', async () => {
    const { service, state } = createScenario()

    const result = await service.createOrder(
      { ...createInput, contactPhone: '771 555 0000' },
      'admin'
    )

    expect(result.customerId).toBeNull()
    expect(state.customers).toHaveLength(2)
  })

  it('backfills a delivered order without customer and skips quotes', async () => {
    const { service, state } = createScenario()
    const quote = await service.createOrder(
      { ...createInput, contactPhone: '771 555 0000' },
      'admin'
    )
    const delivered = await service.createOrder(
      { ...createInput, contactPhone: null, status: 'delivered' },
      'admin'
    )
    state.orders.get(delivered.id)!.contactPhone = '771 555 0000'

    expect(await service.linkCustomer(quote.id)).toBeNull()
    expect(await service.linkCustomer(delivered.id)).toMatchObject({
      phone: '+527715550000',
    })
    expect(state.orders.get(delivered.id)?.customerId).toBe(
      'draft-+527715550000'
    )
  })

  it('cancels a quote and sets cancelledAt', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')

    await service.changeStatus(id, 'cancelled')

    expect(state.orders.get(id)).toMatchObject({
      cancelledAt: NOW,
      status: 'cancelled',
    })
  })

  it('rejects invalid transitions and unknown orders', async () => {
    const { service } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')

    await expect(service.changeStatus(id, 'delivered')).rejects.toMatchObject({
      code: 'INVALID_TRANSITION',
    })
    await expect(
      service.changeStatus('missing', 'confirmed')
    ).rejects.toMatchObject({ code: 'ORDER_NOT_FOUND' })
  })
})

describe('OrderService payments and notes', () => {
  const payment = {
    amountCents: 5000,
    kind: 'deposit' as const,
    method: 'cash' as const,
    paidAt: null,
  }

  it('adds and deletes payments', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(createInput, 'admin')

    const added = await service.addPayment(id, payment, 'admin')
    expect(state.orders.get(id)?.payments).toHaveLength(1)

    await service.deletePayment(id, added.id)
    expect(state.orders.get(id)?.payments).toHaveLength(0)
    await expect(service.deletePayment(id, added.id)).rejects.toMatchObject({
      code: 'PAYMENT_NOT_FOUND',
    })
  })

  it('accepts payments on delivered orders but not on cancelled ones', async () => {
    const { service } = createScenario()
    const delivered = await service.createOrder(
      { ...createInput, status: 'delivered' },
      'admin'
    )
    const cancelled = await service.createOrder(createInput, 'admin')
    await service.changeStatus(cancelled.id, 'cancelled')

    await expect(
      service.addPayment(delivered.id, payment, 'admin')
    ).resolves.toBeDefined()
    await expect(
      service.addPayment(cancelled.id, payment, 'admin')
    ).rejects.toMatchObject({ code: 'ORDER_CANCELLED' })
    await expect(
      service.deletePayment(cancelled.id, 'x')
    ).rejects.toMatchObject({ code: 'ORDER_CANCELLED' })
    await expect(
      service.addPayment('missing', payment, 'admin')
    ).rejects.toMatchObject({ code: 'ORDER_NOT_FOUND' })
  })

  it('edits notes in a final state', async () => {
    const { service, state } = createScenario()
    const { id } = await service.createOrder(
      { ...createInput, status: 'delivered' },
      'admin'
    )

    await service.updateNotes(id, 'Entregado en recepción')

    expect(state.orders.get(id)?.notes).toBe('Entregado en recepción')
  })
})

describe('OrderService.stampOrder', () => {
  /**
   * Creates a delivered order for the given customer.
   *
   * @param service - Service under test.
   * @param customerId - Customer to link, or null.
   */
  async function delivered(
    service: OrderService,
    customerId: string | null
  ): Promise<string> {
    const { id } = await service.createOrder(
      { ...createInput, contactPhone: null, customerId, status: 'delivered' },
      'admin'
    )
    return id
  }

  it('stamps a delivered order and records stampedAt', async () => {
    const { calls, service, state } = createScenario()
    const id = await delivered(service, 'customer-1')

    await service.stampOrder(id, 'admin')

    expect(calls.stamps).toEqual([
      {
        adminId: 'admin',
        cardId: 'card-1',
        orderNumber: formatOrderNumber(1),
        source: 'order',
      },
    ])
    expect(state.orders.get(id)?.stampedAt).toEqual(NOW)
  })

  it('treats DUPLICATE_ORDER as success and records stampedAt', async () => {
    const { service, state } = createScenario({
      addStamp: () =>
        Promise.reject(new LoyaltyError('DUPLICATE_ORDER', 'duplicate')),
    })
    const id = await delivered(service, 'customer-1')

    await service.stampOrder(id, 'admin')

    expect(state.orders.get(id)?.stampedAt).toEqual(NOW)
  })

  it('does not stamp twice', async () => {
    const { calls, service } = createScenario()
    const id = await delivered(service, 'customer-1')

    await service.stampOrder(id, 'admin')
    await service.stampOrder(id, 'admin')

    expect(calls.stamps).toHaveLength(1)
  })

  it('rejects orders that are not delivered', async () => {
    const { service } = createScenario()
    const quote = await service.createOrder(createInput, 'admin')

    await expect(service.stampOrder(quote.id, 'admin')).rejects.toMatchObject({
      code: 'STAMP_NOT_APPLICABLE',
    })
  })

  it('rejects orders without customer or without an active card', async () => {
    const { calls, service } = createScenario()
    const noCustomer = await delivered(service, null)
    const noCard = await delivered(service, 'customer-2')

    await expect(service.stampOrder(noCustomer, 'admin')).rejects.toMatchObject(
      {
        code: 'NO_ACTIVE_CARD',
      }
    )
    await expect(service.stampOrder(noCard, 'admin')).rejects.toMatchObject({
      code: 'NO_ACTIVE_CARD',
    })
    expect(calls.stamps).toHaveLength(0)
  })

  it('maps a voided card to NO_ACTIVE_CARD and keeps stampedAt null', async () => {
    const { service, state } = createScenario({
      addStamp: () => Promise.reject(new LoyaltyError('CARD_VOIDED', 'voided')),
    })
    const id = await delivered(service, 'customer-1')

    await expect(service.stampOrder(id, 'admin')).rejects.toMatchObject({
      code: 'NO_ACTIVE_CARD',
    })
    expect(state.orders.get(id)?.stampedAt).toBeNull()
  })

  it('rejects unknown orders and propagates unexpected failures', async () => {
    const { service } = createScenario({
      addStamp: () => Promise.reject(new Error('boom')),
    })
    const id = await delivered(service, 'customer-1')

    await expect(service.stampOrder('missing', 'admin')).rejects.toMatchObject({
      code: 'ORDER_NOT_FOUND',
    })
    await expect(service.stampOrder(id, 'admin')).rejects.toThrow('boom')
  })
})

type Scenario = {
  calls: {
    events: string[]
    stamps: Array<Parameters<OrderStampPort['addStamp']>[0]>
  }
  service: OrderService
  state: FakeState
}

/**
 * Builds a service backed by in-memory fakes.
 *
 * @param overrides - Optional replacement for the stamp port.
 * @param overrides.addStamp - Custom stamp behaviour.
 */
function createScenario(overrides?: {
  addStamp?: OrderStampPort['addStamp']
}): Scenario {
  const state: FakeState = {
    cards: new Map([['customer-1', 'card-1']]),
    customers: [
      { id: 'customer-1', name: 'Ana López', phone: '+527711234567' },
      { id: 'customer-2', name: 'Luis', phone: '+527719999999' },
    ],
    orders: new Map(),
    sequence: 0,
    snapshots: new Map([
      [
        'mini-brownies-16',
        {
          active: true,
          costCents: 5000,
          id: 'mini-brownies-16',
          name: 'Caja Mini Brownies 16 pzs',
          priceCents: 15_000,
        },
      ],
      [
        'cheesecake',
        {
          active: true,
          costCents: 20_000,
          id: 'cheesecake',
          name: 'Cheesecake',
          priceCents: 40_000,
        },
      ],
    ]),
  }
  const calls: Scenario['calls'] = { events: [], stamps: [] }
  const loyalty: OrderStampPort = {
    addStamp: async (input) => {
      calls.events.push('addStamp')
      calls.stamps.push(input)
      return overrides?.addStamp ? overrides.addStamp(input) : undefined
    },
  }
  const service = new OrderService({
    catalog: {
      getSnapshots: (ids) =>
        Promise.resolve(
          new Map(
            ids.flatMap((id) => {
              const snapshot = state.snapshots.get(id)
              return snapshot ? [[id, snapshot] as const] : []
            })
          )
        ),
    },
    loyalty,
    now: () => NOW,
    unitOfWork: createFakeUnitOfWork(state, calls.events),
  })
  return { calls, service, state }
}

/**
 * In-memory unit of work that records commits.
 *
 * @param state - Mutable fake database.
 * @param events - Ordered log shared with the stamp port.
 */
function createFakeUnitOfWork(
  state: FakeState,
  events: string[]
): OrderUnitOfWork {
  let idCounter = 0
  const nextId = (): string => `id-${(idCounter += 1)}`
  const repositories: OrderRepositories = {
    customers: {
      createDraft: (input) => {
        const existing = state.customers.find(
          (customer) => customer.phone === input.phone
        )
        if (existing) return Promise.resolve(existing)
        const draft = { id: `draft-${input.phone}`, ...input }
        state.customers.push(draft)
        return Promise.resolve(draft)
      },
      findActiveCardId: (customerId) =>
        Promise.resolve(state.cards.get(customerId) ?? null),
      findById: (customerId) =>
        Promise.resolve(
          state.customers.find((customer) => customer.id === customerId) ?? null
        ),
      findByPhoneKey: (key) =>
        Promise.resolve(
          state.customers.find((customer) =>
            customer.phone.replaceAll(/\D/g, '').endsWith(key)
          ) ?? null
        ),
    },
    orders: {
      addPayment: (orderId, input: NewOrderPayment) => {
        const payment: OrderPayment = {
          ...input,
          createdAt: NOW,
          id: nextId(),
          orderId,
        }
        state.orders.get(orderId)?.payments.push(payment)
        return Promise.resolve(payment)
      },
      create: (
        order: NewOrder,
        items: NewOrderItem[],
        payments: NewOrderPayment[]
      ) => {
        const id = nextId()
        const created: OrderWithRelations = {
          ...order,
          createdAt: NOW,
          id,
          items: items.map((item) => ({ ...item, id: nextId(), orderId: id })),
          payments: payments.map((payment) => ({
            ...payment,
            createdAt: NOW,
            id: nextId(),
            orderId: id,
          })),
          updatedAt: NOW,
        }
        state.orders.set(id, created)
        return Promise.resolve(created)
      },
      deletePayment: (orderId, paymentId) => {
        const order = state.orders.get(orderId)
        const before = order?.payments.length ?? 0
        if (order) {
          order.payments = order.payments.filter(
            (payment) => payment.id !== paymentId
          )
        }
        return Promise.resolve((order?.payments.length ?? 0) < before)
      },
      findByIdForUpdate: (orderId) =>
        Promise.resolve(state.orders.get(orderId) ?? null),
      nextOrderNumber: () => {
        state.sequence += 1
        return Promise.resolve(formatOrderNumber(state.sequence))
      },
      replaceItems: (orderId, items) => {
        const order = state.orders.get(orderId)
        if (order) {
          order.items = items.map((item): OrderItem => ({
            ...item,
            id: nextId(),
            orderId,
          }))
        }
        return Promise.resolve()
      },
      update: (orderId, patch) => {
        const order = state.orders.get(orderId)
        if (order) Object.assign(order, patch)
        return Promise.resolve()
      },
      updateItemCost: (orderId, itemId, unitCostCents) => {
        const item = state.orders
          .get(orderId)
          ?.items.find((candidate) => candidate.id === itemId)
        if (item) item.unitCostCents = unitCostCents
        return Promise.resolve(item !== undefined)
      },
    },
  }

  return {
    runInTransaction: async (work) => {
      const result = await work(repositories)
      events.push('commit')
      return result
    },
  }
}
