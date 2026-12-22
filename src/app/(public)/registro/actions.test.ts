import { LoyaltyError } from '@/domain/loyalty/errors'
import { PUBLIC_REGISTRATIONS_PER_HOUR } from '@/domain/referrals/public-registration-policy'
import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  consume: vi.fn(),
  getSettings: vi.fn(),
  hasReachedLimit: vi.fn(),
  headers: vi.fn(),
  linkOrphanOrders: vi.fn(),
  redirect: vi.fn(),
  registerCustomer: vi.fn(),
}))

vi.mock('next/headers', () => ({ headers: mocks.headers }))
vi.mock('next/navigation', () => ({ redirect: mocks.redirect }))
vi.mock('@/infrastructure/auth/login-rate-limiter', () => ({
  publicFormRateLimiter: { consume: mocks.consume },
}))
vi.mock('@/infrastructure/db/orders', () => ({
  linkOrphanOrdersByPhone: mocks.linkOrphanOrders,
}))
vi.mock('@/infrastructure/db/public-referrals', () => ({
  getPublicRegistrationSettings: mocks.getSettings,
  hasReachedPublicRegistrationLimit: mocks.hasReachedLimit,
}))
vi.mock('@/infrastructure/loyalty-service', () => ({
  loyaltyService: { registerCustomer: mocks.registerCustomer },
}))

import { registerPublicCustomerAction } from './actions'

const validForm = (): FormData => {
  const formData = new FormData()
  formData.set('birthday', '1990-05-10')
  formData.set('email', 'public@example.com')
  formData.set('name', 'Cliente Público')
  formData.set('phone', '771 123 4567')
  formData.set('privacyAccepted', 'on')
  formData.set('website', '')
  return formData
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.consume.mockReturnValue(true)
  mocks.getSettings.mockResolvedValue({
    enabled: true,
    rewardText: 'un brownie',
    stampsGoal: 10,
  })
  mocks.hasReachedLimit.mockResolvedValue(false)
  mocks.linkOrphanOrders.mockResolvedValue(0)
  mocks.headers.mockResolvedValue(
    new Headers({ 'x-forwarded-for': '203.0.113.4, 10.0.0.1' })
  )
  mocks.registerCustomer.mockResolvedValue({
    card: { customerId: 'customer-1' },
    claimToken: 'claim-secret',
  })
})

describe('registerPublicCustomerAction', () => {
  it('rejects the honeypot before consuming capacity', async () => {
    const formData = validForm()
    formData.set('website', 'https://spam.example')
    await expect(registerPublicCustomerAction({}, formData)).resolves.toEqual({
      error: 'Revisa los datos y acepta el aviso de privacidad.',
    })
    expect(mocks.consume).not.toHaveBeenCalled()
  })

  it('uses the first forwarded IP and the named global cap', async () => {
    mocks.hasReachedLimit.mockResolvedValue(true)
    await expect(
      registerPublicCustomerAction({}, validForm())
    ).resolves.toEqual({
      error: 'Estamos recibiendo muchos registros. Intenta en un rato.',
    })
    expect(mocks.consume).toHaveBeenCalledWith('registro:203.0.113.4')
    expect(mocks.hasReachedLimit).toHaveBeenCalledWith(
      PUBLIC_REGISTRATIONS_PER_HOUR
    )
  })

  it('rejects a stale form when registration is disabled', async () => {
    mocks.getSettings.mockResolvedValue({
      enabled: false,
      rewardText: 'un brownie',
      stampsGoal: 10,
    })
    await expect(
      registerPublicCustomerAction({}, validForm())
    ).resolves.toEqual({
      error: 'El registro no está disponible por ahora. Pídela en la tienda.',
    })
    expect(mocks.registerCustomer).not.toHaveBeenCalled()
  })

  it('does not leak a claim URL or token for duplicate identity', async () => {
    mocks.registerCustomer.mockRejectedValue(
      new LoyaltyError('CUSTOMER_ALREADY_EXISTS', 'duplicate')
    )
    const result = await registerPublicCustomerAction({}, validForm())
    expect(result.error).toBe(
      'Ya tienes una tarjeta con ese teléfono o correo. Pídela en la tienda.'
    )
    expect(result.error).not.toContain('/c/')
    expect(result.error).not.toContain('claim-secret')
  })

  it('registers with public source and redirects to claim', async () => {
    await registerPublicCustomerAction({}, validForm())
    expect(mocks.registerCustomer).toHaveBeenCalledWith(
      expect.objectContaining({
        phone: '+527711234567',
        source: 'public',
      })
    )
    expect(mocks.linkOrphanOrders).toHaveBeenCalledWith(
      'customer-1',
      '+527711234567'
    )
    expect(mocks.redirect).toHaveBeenCalledWith('/c/claim-secret')
  })
})
