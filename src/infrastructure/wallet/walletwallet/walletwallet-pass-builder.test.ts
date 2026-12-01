import type { WalletCard } from '@/domain/loyalty/wallet-provider'
import { formatStampProgress } from '@/infrastructure/wallet/apple/apple-card-content'
import { ApplePassBuilder } from '@/infrastructure/wallet/apple/apple-pass-builder'
import { describe, expect, it } from 'vitest'

import { WalletWalletPassBuilder } from './walletwallet-pass-builder'

const card: WalletCard = {
  accountName: 'Cliente Prueba',
  appleAuthToken: 'apple-auth-token',
  birthdayPromoActive: false,
  birthdayPromoText: 'Promo de cumpleaños',
  cardId: 'card-id',
  platform: 'apple',
  publicCode: 'CB-2345',
  referralUrl: 'https://example.com/r/CB-2345',
  rewardText: 'Brownie de regalo',
  stampCount: 3,
  stampsRequired: 8,
  status: 'active',
  storeLatitude: 20.116710019053915,
  storeLongitude: -98.74697712947373,
  storeName: 'Central Brownies',
  storeRelevantText: 'Estás cerca de Central Brownies',
}

/**
 * Builds the WalletWallet body for one card variant.
 *
 * @param overrides - Card fields to replace.
 */
function build(overrides: Partial<WalletCard> = {}) {
  return new WalletWalletPassBuilder({
    appUrl: 'https://example.com/',
    card: { ...card, ...overrides },
  }).build()
}

describe('WalletWalletPassBuilder', () => {
  it('draws 0, half, and completed stamp progress', () => {
    expect(formatStampProgress({ ...card, stampCount: 0 })).toBe('○○○○○○○🎁')
    expect(formatStampProgress(card)).toBe('●●●○○○○🎁')
    expect(formatStampProgress({ ...card, stampCount: 8 })).toBe('●●●●●●●●🎁')
  })

  it('compresses stamp progress when the goal is greater than 12', () => {
    expect(
      formatStampProgress({ ...card, stampCount: 3, stampsRequired: 13 })
    ).toBe('●×3  ○×10')
  })

  it('keeps stable field positions and labels', () => {
    const body = build()
    expect(body.headerFields).toEqual([
      {
        changeMessage: '¡Un brownie más! Llevas %@.',
        label: 'SELLOS',
        value: '3/8',
      },
    ])
    expect(body.primaryFields).toEqual([{ value: '●●●○○○○🎁' }])
    expect(body.secondaryFields).toEqual([
      { label: 'CLIENTE', value: 'Cliente Prueba' },
      { label: 'PREMIO', value: 'Brownie de regalo' },
    ])
    expect(body.backFields).toEqual([
      {
        label: 'INVITA A UN AMIGO',
        value: 'https://example.com/r/CB-2345',
      },
      { label: 'CLIENTE', value: 'Cliente Prueba · CB-2345' },
      { label: 'AVISO DE PRIVACIDAD', value: 'https://example.com/privacidad' },
    ])
  })

  it('switches the reward field when the goal is complete', () => {
    const body = build({ stampCount: 8 })
    expect(body.secondaryFields[1]).toEqual({
      changeMessage: '%@: tu brownie de regalo te espera.',
      label: 'PREMIO',
      value: 'Listo para canjear',
    })
  })

  it('replaces the reward field during the birthday window', () => {
    const body = build({ birthdayPromoActive: true })
    expect(body.secondaryFields[1]).toEqual({
      changeMessage: '¡Feliz cumple! %@ esta semana.',
      label: 'CUMPLEAÑOS',
      value: 'Promo especial',
    })
  })

  it('stays within the WalletWallet field limits', () => {
    const body = build()
    const fields = [
      ...body.headerFields,
      ...body.primaryFields,
      ...body.secondaryFields,
      ...body.backFields,
    ]
    for (const field of fields) {
      expect(field.value.length).toBeLessThanOrEqual(256)
      expect(field.label?.length ?? 0).toBeLessThanOrEqual(64)
      expect(field.changeMessage?.length ?? 0).toBeLessThanOrEqual(128)
    }
  })

  it('shares labels and change messages with the native Apple builder', () => {
    const native = new ApplePassBuilder({
      appUrl: 'https://example.com',
      card: { ...card, stampCount: 8 },
      passTypeIdentifier: 'pass.com.example.central',
      teamIdentifier: 'TEAM123456',
    }).build()
    const wallet = build({ stampCount: 8 })

    expect(wallet.headerFields[0]).toMatchObject({
      changeMessage: native.storeCard.headerFields[0]?.changeMessage,
      label: native.storeCard.headerFields[0]?.label,
      value: native.storeCard.headerFields[0]?.value,
    })
    expect(wallet.secondaryFields).toEqual(
      native.storeCard.secondaryFields.map(
        ({ changeMessage, label, value }) => ({
          ...(changeMessage ? { changeMessage } : {}),
          label,
          value,
        })
      )
    )
  })
})
