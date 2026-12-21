import type { WalletCard } from '@/domain/loyalty/wallet-provider'
import { describe, expect, it } from 'vitest'

import { GoogleLoyaltyObjectBuilder } from './google-loyalty-object-builder'

const card: WalletCard = {
  accountName: 'Cliente Prueba',
  appleAuthToken: null,
  birthdayPromoActive: false,
  birthdayPromoText: 'Promo de cumpleaños',
  cardId: 'card-id',
  firstRewardRedeemed: false,
  firstRewardText: '15% de descuento',
  platform: 'google',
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

describe('GoogleLoyaltyObjectBuilder', () => {
  it('builds supported loyalty fields and merchant locations', () => {
    const builder = new GoogleLoyaltyObjectBuilder({
      card,
      classId: 'issuer.loyalty',
      issuerId: 'issuer',
      logoUrl: 'https://cdn.example.com/logo.png',
      stripBaseUrl: 'https://example.com',
    })
    const loyaltyClass = builder.buildClass()
    const loyaltyObject = builder.buildObject()

    expect(loyaltyClass).toMatchObject({
      hexBackgroundColor: '#141110',
      id: 'issuer.loyalty',
      merchantLocations: [
        {
          latitude: card.storeLatitude,
          longitude: card.storeLongitude,
        },
      ],
      multipleDevicesAndHoldersAllowedStatus: 'ONE_USER_ALL_DEVICES',
      programLogo: {
        sourceUri: { uri: 'https://cdn.example.com/logo.png' },
      },
      programName: 'Central Brownies',
    })
    expect(loyaltyObject).toMatchObject({
      accountId: 'CB-2345',
      classId: 'issuer.loyalty',
      heroImage: {
        sourceUri: {
          uri: 'https://example.com/api/wallet/strip?stamps=3&perReward=4',
        },
      },
      id: 'issuer.card-id',
      linksModuleData: {
        uris: [
          { uri: card.referralUrl },
          { id: 'whatsapp_link', uri: 'https://wa.me/527711856371' },
        ],
      },
      loyaltyPoints: { balance: { string: '3 de 8' }, label: 'Sellos' },
      merchantLocations: [
        {
          latitude: card.storeLatitude,
          longitude: card.storeLongitude,
        },
      ],
      secondaryLoyaltyPoints: {
        balance: { string: '1' },
        label: 'Te faltan',
      },
      state: 'ACTIVE',
    })
    expect(loyaltyObject).not.toHaveProperty('locations')
    expect(loyaltyObject.textModulesData.map((module) => module.id)).toEqual([
      'reward_first',
      'reward',
      'birthday_info',
      'visit',
    ])
  })

  it('marks a voided card inactive', () => {
    const builder = new GoogleLoyaltyObjectBuilder({
      card: { ...card, status: 'voided' },
      classId: 'issuer.loyalty',
      issuerId: 'issuer',
      logoUrl: 'https://cdn.example.com/logo.png',
      stripBaseUrl: 'https://example.com',
    })

    expect(builder.buildObject().state).toBe('INACTIVE')
  })

  it('switches secondary points to the ready reward state', () => {
    const builder = new GoogleLoyaltyObjectBuilder({
      card: { ...card, stampCount: 10 },
      classId: 'issuer.loyalty',
      issuerId: 'issuer',
      logoUrl: 'https://cdn.example.com/logo.png',
      stripBaseUrl: 'https://example.com',
    })

    expect(builder.buildObject().secondaryLoyaltyPoints).toEqual({
      balance: { string: 'Listo' },
      label: 'Premio',
    })
  })
})
