import type { WalletCard } from '@/domain/loyalty/wallet-provider'
import {
  WalletWalletApiError,
  WalletWalletQuotaError,
} from '@/infrastructure/wallet/walletwallet/walletwallet-api-error'
import type { WalletWalletConfig } from '@/infrastructure/wallet/walletwallet/walletwallet-config'
import { WalletWalletAdapter } from '@/infrastructure/wallet/walletwallet/walletwallet-wallet-adapter'
import { describe, expect, it, vi } from 'vitest'

vi.hoisted(() => {
  process.env.APP_URL = 'https://example.com'
  process.env.DATABASE_URL = 'postgres://example:example@localhost/example'
  process.env.SESSION_SECRET = 'test-secret-that-is-at-least-32-characters'
})

const card: WalletCard = {
  accountName: 'Cliente Prueba',
  appleAuthToken: null,
  birthdayPromoActive: false,
  birthdayPromoText: 'Promo de cumpleaños',
  cardId: 'card-id',
  firstRewardRedeemed: false,
  firstRewardText: '15% de descuento',
  platform: 'apple',
  publicCode: 'CB-2345',
  referralUrl: 'https://example.com/r/CB-2345',
  rewardText: 'Brownie de regalo',
  stampCount: 3,
  stampsPerReward: 4,
  status: 'active',
  storeLatitude: 20.116710019053915,
  storeLongitude: -98.74697712947373,
  storeName: 'Central Brownies',
  storeRelevantText: 'Estás cerca de Central Brownies',
}

const config: WalletWalletConfig = {
  apiBaseUrl: 'https://api.walletwallet.test',
  apiKey: 'ww_live_test_secret_key',
  appUrl: 'https://example.com',
  proFeatures: true,
}

/** Creates an adapter with fully replaceable collaborators. */
function setup() {
  const client = {
    createPass: vi.fn(),
    deletePass: vi.fn().mockResolvedValue(undefined),
    downloadPass: vi.fn(),
    updatePass: vi.fn().mockResolvedValue({ unchanged: false }),
  }
  const serialStore = {
    clear: vi.fn().mockResolvedValue(undefined),
    find: vi.fn().mockResolvedValue(null),
    reserve: vi.fn(),
  }
  const quotaStore = {
    clear: vi.fn().mockResolvedValue(undefined),
    findResetDate: vi.fn().mockResolvedValue(null),
    record: vi.fn().mockResolvedValue(undefined),
    recordBasicMode: vi.fn().mockResolvedValue(undefined),
  }
  const logger = { error: vi.fn() }
  const adapter = new WalletWalletAdapter({
    client,
    config,
    logger,
    quotaStore,
    serialStore,
  })
  return { adapter, client, logger, quotaStore, serialStore }
}

describe('WalletWalletAdapter', () => {
  it('creates a pass and reserves its serial', async () => {
    const { adapter, client, quotaStore, serialStore } = setup()
    serialStore.find.mockResolvedValue(null)
    serialStore.reserve.mockResolvedValue('serial-1')
    client.createPass.mockResolvedValue({
      passData: new Uint8Array([1, 2]),
      serialNumber: 'serial-1',
    })

    const result = await adapter.issue(card)

    expect([...(result.passData ?? [])]).toEqual([1, 2])
    expect(serialStore.reserve).toHaveBeenCalledWith('card-id', 'serial-1')
    expect(client.downloadPass).not.toHaveBeenCalled()
    expect(quotaStore.clear).toHaveBeenCalled()
  })

  it('updates an existing serial and downloads its current pkpass', async () => {
    const { adapter, client, serialStore } = setup()
    serialStore.find.mockResolvedValue('serial-1')
    client.downloadPass.mockResolvedValue(new Uint8Array([3, 4]))

    const result = await adapter.issue(card)

    expect(client.updatePass).toHaveBeenCalledWith(
      'serial-1',
      expect.objectContaining({ barcodeValue: 'CB-2345' })
    )
    expect(client.downloadPass).toHaveBeenCalledWith('serial-1')
    expect(client.createPass).not.toHaveBeenCalled()
    expect([...(result.passData ?? [])]).toEqual([3, 4])
  })

  it('deletes a voided pass instead of updating it', async () => {
    const { adapter, client, serialStore } = setup()
    serialStore.find.mockResolvedValue('serial-1')

    await adapter.update({ ...card, status: 'voided' })

    expect(client.deletePass).toHaveBeenCalledWith('serial-1')
    expect(client.updatePass).not.toHaveBeenCalled()
  })

  it('records quota exhaustion and rethrows', async () => {
    const { adapter, client, logger, quotaStore, serialStore } = setup()
    serialStore.find.mockResolvedValue(null)
    client.createPass.mockRejectedValue(
      new WalletWalletQuotaError(429, 'Monthly quota exceeded', '2027-01-01')
    )

    await expect(adapter.issue(card)).rejects.toMatchObject({
      name: 'WalletWalletQuotaError',
      resetDate: '2027-01-01',
    })
    expect(quotaStore.record).toHaveBeenCalledWith('2027-01-01')
    expect(logger.error).toHaveBeenCalled()
  })

  it('retries one rejected Pro create in basic mode and records the notice', async () => {
    const { adapter, client, quotaStore, serialStore } = setup()
    serialStore.reserve.mockResolvedValue('serial-1')
    client.createPass
      .mockRejectedValueOnce(
        new WalletWalletApiError(403, 'Pro plan required for stripURL')
      )
      .mockResolvedValueOnce({
        passData: new Uint8Array([1]),
        serialNumber: 'serial-1',
      })

    await expect(adapter.issue(card)).resolves.toMatchObject({
      passData: new Uint8Array([1]),
    })
    expect(client.createPass).toHaveBeenCalledTimes(2)
    expect(client.createPass.mock.calls[0]?.[0]).not.toHaveProperty(
      'primaryFields'
    )
    expect(client.createPass.mock.calls[1]?.[0]).toHaveProperty('primaryFields')
    expect(quotaStore.recordBasicMode).toHaveBeenCalledOnce()
  })

  it('retries one rejected Pro update in basic mode', async () => {
    const { adapter, client, quotaStore, serialStore } = setup()
    serialStore.find.mockResolvedValue('serial-1')
    client.updatePass
      .mockRejectedValueOnce(
        new WalletWalletApiError(403, 'Pro plan required for stripURL')
      )
      .mockResolvedValueOnce({ unchanged: false })
    client.downloadPass.mockResolvedValue(new Uint8Array([2]))

    await adapter.issue(card)

    expect(client.updatePass).toHaveBeenCalledTimes(2)
    expect(client.updatePass.mock.calls[0]?.[1]).not.toHaveProperty(
      'primaryFields'
    )
    expect(client.updatePass.mock.calls[1]?.[1]).toHaveProperty('primaryFields')
    expect(quotaStore.recordBasicMode).toHaveBeenCalledOnce()
  })

  it('does not retry an unrelated 400', async () => {
    const { adapter, client, quotaStore } = setup()
    client.createPass.mockRejectedValue(
      new WalletWalletApiError(400, 'barcodeFormat is invalid')
    )

    await expect(adapter.issue(card)).rejects.toMatchObject({ status: 400 })
    expect(client.createPass).toHaveBeenCalledOnce()
    expect(quotaStore.recordBasicMode).not.toHaveBeenCalled()
  })

  it('deletes the losing pass and uses the serial race winner', async () => {
    const { adapter, client, serialStore } = setup()
    serialStore.find.mockResolvedValue(null)
    serialStore.reserve.mockResolvedValue('winner')
    client.createPass.mockResolvedValue({
      passData: new Uint8Array([9]),
      serialNumber: 'loser',
    })
    client.downloadPass.mockResolvedValue(new Uint8Array([7, 8]))

    const result = await adapter.issue(card)

    expect(client.deletePass).toHaveBeenCalledWith('loser')
    expect(client.downloadPass).toHaveBeenCalledWith('winner')
    expect([...(result.passData ?? [])]).toEqual([7, 8])
  })

  it('recreates the pass when an existing serial is gone', async () => {
    const { adapter, client, serialStore } = setup()
    serialStore.find.mockResolvedValue('old-serial')
    client.updatePass.mockRejectedValue(
      new WalletWalletApiError(404, 'Pass not found')
    )
    serialStore.reserve.mockResolvedValue('new-serial')
    client.createPass.mockResolvedValue({
      passData: new Uint8Array([5]),
      serialNumber: 'new-serial',
    })

    const result = await adapter.issue(card)

    expect(serialStore.clear).toHaveBeenCalledWith('card-id', 'old-serial')
    expect(serialStore.reserve).toHaveBeenCalledWith('card-id', 'new-serial')
    expect([...(result.passData ?? [])]).toEqual([5])
  })

  it('does nothing when an unclaimed card has no serial', async () => {
    const { adapter, client, serialStore } = setup()
    serialStore.find.mockResolvedValue(null)

    await adapter.update(card)

    expect(client.updatePass).not.toHaveBeenCalled()
    expect(client.deletePass).not.toHaveBeenCalled()
  })

  it('keeps notify as a no-op', async () => {
    const { adapter, client } = setup()

    await adapter.notify(card, {
      body: 'Mensaje',
      header: 'Título',
      id: 'notification-1',
    })

    expect(client.createPass).not.toHaveBeenCalled()
    expect(client.updatePass).not.toHaveBeenCalled()
    expect(client.deletePass).not.toHaveBeenCalled()
  })
})
