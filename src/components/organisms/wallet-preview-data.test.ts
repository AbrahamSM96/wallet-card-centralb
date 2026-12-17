import { ApplePassBuilder } from '@/infrastructure/wallet/apple/apple-pass-builder'
import { GoogleLoyaltyObjectBuilder } from '@/infrastructure/wallet/google/google-loyalty-object-builder'
import { describe, expect, it } from 'vitest'

import {
  createWalletPreviewModels,
  type SettingsPreviewValues,
  updateSettingsPreview,
} from './wallet-preview-data'

const settings: SettingsPreviewValues = {
  birthdayPromoText: 'Promo de cumpleaños',
  firstRewardText: '15% de descuento',
  rewardText: 'Brownie de regalo',
  stampsPerReward: 4,
  storeLatitude: 20.1167,
  storeLongitude: -98.7469,
  storeName: 'Central Brownies',
  storeRelevantText: 'Cerca de la tienda',
}

describe('wallet preview data', () => {
  it('updates text live and retains the last valid goal', () => {
    const changed = updateSettingsPreview(
      settings,
      'rewardText',
      'Dos brownies'
    )
    expect(changed.rewardText).toBe('Dos brownies')
    expect(
      updateSettingsPreview(changed, 'stampsPerReward', '').stampsPerReward
    ).toBe(4)
    expect(
      updateSettingsPreview(changed, 'stampsPerReward', '13').stampsPerReward
    ).toBe(4)
    expect(
      updateSettingsPreview(changed, 'stampsPerReward', '5').stampsPerReward
    ).toBe(5)
  })

  it.each([
    { birthdayPromoActive: false, stamps: 0 },
    { birthdayPromoActive: false, stamps: 5 },
    { birthdayPromoActive: false, stamps: 10 },
    { birthdayPromoActive: true, stamps: 5 },
  ])('matches both production builders for %o', (state) => {
    const preview = createWalletPreviewModels(
      settings,
      state,
      'https://example.com'
    )
    const google = new GoogleLoyaltyObjectBuilder({
      card: preview.card,
      classId: 'preview.central_brownies',
      issuerId: 'preview',
      logoUrl: 'https://example.com/brand/google-logo.png',
      stripBaseUrl: 'https://example.com',
    }).buildObject()
    const apple = new ApplePassBuilder({
      appUrl: 'https://example.com',
      card: preview.card,
      passTypeIdentifier: 'pass.preview.central-brownies',
      teamIdentifier: 'PREVIEW123',
    }).build()

    expect(preview.googleObject.loyaltyPoints).toEqual(google.loyaltyPoints)
    expect(preview.googleObject.secondaryLoyaltyPoints).toEqual(
      google.secondaryLoyaltyPoints
    )
    expect(preview.googleObject.textModulesData).toEqual(google.textModulesData)
    expect(preview.apple.storeCard.headerFields).toEqual(
      apple.storeCard.headerFields
    )
    expect(preview.apple.storeCard.secondaryFields).toEqual(
      apple.storeCard.secondaryFields
    )
  })
})
