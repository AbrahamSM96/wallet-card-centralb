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

/**
 * Builds the WalletWallet body for one card variant.
 *
 * @param overrides - Card fields to replace.
 */
function build(overrides: Partial<WalletCard> = {}) {
  return new WalletWalletPassBuilder({
    appUrl: 'https://example.com/',
    card: { ...card, ...overrides },
    proFeatures: false,
  }).build()
}

/**
 * Builds the Pro/trial WalletWallet body for one card variant.
 *
 * @param overrides - Card fields to replace.
 */
function buildPro(overrides: Partial<WalletCard> = {}) {
  return new WalletWalletPassBuilder({
    appUrl: 'https://example.com/',
    card: { ...card, ...overrides },
    proFeatures: true,
  }).build()
}

describe('WalletWalletPassBuilder', () => {
  it('draws both reward rows from empty to complete', () => {
    expect(formatStampProgress({ ...card, stampCount: 0 })).toBe(
      '○○○○🎁 ○○○○🎁'
    )
    expect(formatStampProgress(card)).toBe('●●●○🎁 ○○○○🎁')
    expect(formatStampProgress({ ...card, stampCount: 6 })).toBe(
      '●●●●🎁 ●●○○🎁'
    )
    expect(formatStampProgress({ ...card, stampCount: 11 })).toBe(
      '●●●●🎁 ●●●●🎁'
    )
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
    expect(body.primaryFields).toEqual([{ value: '●●●○🎁 ○○○○🎁' }])
    expect(body.secondaryFields).toEqual([
      { label: 'CLIENTE', value: 'Cliente Prueba' },
      { label: 'PREMIO EN 1', value: '15% de descuento' },
    ])
    expect(body.backFields.map((field) => field.label)).toEqual([
      'CÓMO FUNCIONA',
      'INVITA A UN AMIGO',
      'CUMPLEAÑOS',
      'VISÍTANOS',
      'CLIENTE',
    ])
    expect(body.backFields).toEqual(
      expect.arrayContaining([
        {
          label: 'INVITA A UN AMIGO',
          value: 'https://example.com/r/CB-2345',
        },
        { label: 'CLIENTE', value: 'Cliente Prueba · CB-2345' },
      ])
    )
    expect(body.backFields[0]?.value).toContain('Con 4 sellos ganas')
    expect(body.backFields[2]?.value).toContain('WhatsApp al 771 185 6371')
    expect(body.backFields[3]?.value).toContain('10:00 a.m. a 6:00 p.m.')
  })

  it('builds branded Pro presentation without primary fields', () => {
    const body = buildPro()
    expect(body).toMatchObject({
      color: '#141110',
      iconURL: 'https://example.com/brand/apple-icon@3x.png',
      locations: [
        {
          latitude: 20.116710019053915,
          longitude: -98.74697712947373,
          relevantText: 'Estás cerca de Central Brownies',
        },
      ],
      logoURL: 'https://example.com/brand/apple-logo-square@3x.png',
      stripURL:
        'https://example.com/api/wallet/strip?stamps=3&perReward=4&size=walletwallet',
    })
    expect(body).not.toHaveProperty('colorPreset')
    expect(body).not.toHaveProperty('primaryFields')
    expect(body.logoURL).toMatch(/apple-logo-square@3x\.png$/)
  })

  it('shows the first reward as ready after the first row', () => {
    const body = build({ stampCount: 4 })
    expect(body.secondaryFields[1]).toEqual({
      changeMessage: '¡Premio listo! %@',
      label: 'PREMIO LISTO',
      value: '15% de descuento',
    })
  })

  it('moves to the second reward once the first one is redeemed', () => {
    expect(
      build({ firstRewardRedeemed: true, stampCount: 5 }).secondaryFields[1]
    ).toEqual({ label: 'PREMIO EN 3', value: 'Brownie de regalo' })
    expect(
      build({ firstRewardRedeemed: true, stampCount: 8 }).secondaryFields[1]
    ).toEqual({
      changeMessage: '¡Premio listo! %@',
      label: 'PREMIO LISTO',
      value: 'Brownie de regalo',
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
      ...(body.primaryFields ?? []),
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

  it('shares native labels and values in Pro mode', () => {
    const native = new ApplePassBuilder({
      appUrl: 'https://example.com',
      card,
      passTypeIdentifier: 'pass.com.example.central',
      teamIdentifier: 'TEAM123456',
    }).build()
    const wallet = buildPro()

    expect(wallet.headerFields).toEqual(
      native.storeCard.headerFields.map(({ changeMessage, label, value }) => ({
        ...(changeMessage ? { changeMessage } : {}),
        label,
        value,
      }))
    )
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
