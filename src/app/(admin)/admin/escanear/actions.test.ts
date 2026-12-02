import { beforeEach, describe, expect, it, vi } from 'vitest'

const mocks = vi.hoisted(() => ({
  findCardByPublicCode: vi.fn(),
  requireAdmin: vi.fn(),
}))

vi.mock('@/infrastructure/auth/require-admin', () => ({
  requireAdmin: mocks.requireAdmin,
}))
vi.mock('@/infrastructure/db/admin-dashboard', () => ({
  findCardByPublicCode: mocks.findCardByPublicCode,
}))

import { findCardByPublicCodeAction } from './actions'

beforeEach(() => {
  mocks.findCardByPublicCode.mockReset()
  mocks.requireAdmin.mockReset().mockResolvedValue({ id: 'admin-id' })
})

describe('findCardByPublicCodeAction', () => {
  it.each(['active', 'flagged'] as const)(
    'resolves a %s card to its customer',
    async (status) => {
      mocks.findCardByPublicCode.mockResolvedValue({
        customerId: 'customer-id',
        status,
      })

      await expect(findCardByPublicCodeAction('cb6x4f')).resolves.toEqual({
        customerId: 'customer-id',
        status: 'found',
      })
      expect(mocks.findCardByPublicCode).toHaveBeenCalledWith('CB-6X4F')
    }
  )

  it('returns the owning customer for a voided card', async () => {
    mocks.findCardByPublicCode.mockResolvedValue({
      customerId: 'customer-id',
      status: 'voided',
    })

    await expect(findCardByPublicCodeAction('CB-6X4F')).resolves.toEqual({
      customerId: 'customer-id',
      message: 'Esta tarjeta fue anulada.',
      status: 'voided',
    })
  })

  it('returns a stable result when the card does not exist', async () => {
    mocks.findCardByPublicCode.mockResolvedValue(null)
    await expect(findCardByPublicCodeAction('CB-6X4F')).resolves.toEqual({
      message: 'No encontramos esa tarjeta.',
      status: 'not_found',
    })
  })

  it('rejects invalid input before querying cards', async () => {
    await expect(
      findCardByPublicCodeAction('https://example.com')
    ).resolves.toEqual({
      message: 'Código no reconocido.',
      status: 'invalid',
    })
    expect(mocks.findCardByPublicCode).not.toHaveBeenCalled()
  })

  it('rejects before lookup when there is no admin session', async () => {
    mocks.requireAdmin.mockRejectedValue(new Error('Unauthorized'))
    await expect(findCardByPublicCodeAction('CB-6X4F')).rejects.toThrow(
      'Unauthorized'
    )
    expect(mocks.findCardByPublicCode).not.toHaveBeenCalled()
  })
})
