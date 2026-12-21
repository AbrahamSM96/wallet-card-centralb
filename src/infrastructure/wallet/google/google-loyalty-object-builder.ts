import { siteConfig } from '@/config/site'
import { cardGoal } from '@/domain/loyalty/reward-plan'
import type { WalletCard } from '@/domain/loyalty/wallet-provider'

import {
  birthdayBackText,
  describeNextReward,
} from '../apple/apple-card-content'

import { googleWalletEnum } from './google-wallet-enums'

export type GoogleLoyaltyClass = {
  countryCode: 'MX'
  hexBackgroundColor: string
  id: string
  issuerName: string
  merchantLocations: Array<{
    latitude: number
    longitude: number
  }>
  multipleDevicesAndHoldersAllowedStatus: 'ONE_USER_ALL_DEVICES'
  programLogo: {
    contentDescription: {
      defaultValue: {
        language: 'es-MX'
        value: string
      }
    }
    sourceUri: { uri: string }
  }
  programName: string
  reviewStatus: 'UNDER_REVIEW'
}

export type GoogleLoyaltyObject = {
  accountId: string
  accountName: string
  barcode: {
    type: 'QR_CODE'
    value: string
  }
  classId: string
  id: string
  heroImage: {
    contentDescription: {
      defaultValue: {
        language: 'es-MX'
        value: string
      }
    }
    sourceUri: { uri: string }
  }
  linksModuleData: {
    uris: Array<{
      description: string
      id: string
      uri: string
    }>
  }
  loyaltyPoints: {
    balance: { string: string }
    label: string
  }
  merchantLocations: Array<{
    latitude: number
    longitude: number
  }>
  secondaryLoyaltyPoints: {
    balance: { string: string }
    label: string
  }
  state: 'ACTIVE' | 'INACTIVE'
  textModulesData: Array<{
    body: string
    header: string
    id: string
  }>
}

type GoogleLoyaltyObjectBuilderInput = {
  card: WalletCard
  classId: string
  issuerId: string
  logoUrl: string
  stripBaseUrl: string
}

/** Builds Google LoyaltyClass and LoyaltyObject resources from domain data. */
export class GoogleLoyaltyObjectBuilder {
  readonly #card: WalletCard
  readonly #classId: string
  readonly #issuerId: string
  readonly #logoUrl: string
  readonly #stripBaseUrl: string

  /**
   * Creates a builder for one wallet card.
   *
   * @param input - IDs, application URL, and card presentation data.
   * @param input.card - Domain wallet card data.
   * @param input.classId - Fully-qualified Google class ID.
   * @param input.issuerId - Google Wallet issuer ID.
   * @param input.logoUrl - Public HTTPS logo URL.
   * @param input.stripBaseUrl - Public application URL for the stamp strip.
   */
  constructor({
    card,
    classId,
    issuerId,
    logoUrl,
    stripBaseUrl,
  }: GoogleLoyaltyObjectBuilderInput) {
    this.#card = card
    this.#classId = classId
    this.#issuerId = issuerId
    this.#logoUrl = logoUrl
    this.#stripBaseUrl = stripBaseUrl.replace(/\/$/, '')
  }

  /** Builds the shared loyalty class using supported current fields. */
  buildClass(): GoogleLoyaltyClass {
    return {
      countryCode: 'MX',
      hexBackgroundColor: '#141110',
      id: this.#classId,
      issuerName: siteConfig.name,
      merchantLocations: [this.#merchantLocation()],
      multipleDevicesAndHoldersAllowedStatus:
        googleWalletEnum.multipleHolderStatus,
      programLogo: {
        contentDescription: {
          defaultValue: {
            language: 'es-MX',
            value: `Logo de ${siteConfig.name}`,
          },
        },
        sourceUri: { uri: this.#logoUrl },
      },
      programName: siteConfig.name,
      reviewStatus: googleWalletEnum.reviewStatus,
    }
  }

  /** Builds one loyalty object with stamps, referral link, and location. */
  buildObject(): GoogleLoyaltyObject {
    const perReward = this.#card.stampsPerReward
    const goal = cardGoal(perReward)
    const shownStamps = Math.min(this.#card.stampCount, goal)
    const nextReward = describeNextReward(this.#card)
    const textModulesData: GoogleLoyaltyObject['textModulesData'] = [
      {
        body: this.#card.firstRewardText,
        header: `Premio al llegar a ${perReward} sellos`,
        id: 'reward_first',
      },
      {
        body: this.#card.rewardText,
        header: `Premio al llegar a ${goal} sellos`,
        id: 'reward',
      },
    ]
    if (this.#card.birthdayPromoActive) {
      textModulesData.push({
        body: this.#card.birthdayPromoText,
        header: '¡Feliz cumpleaños!',
        id: 'birthday_promotion',
      })
    }
    textModulesData.push(
      {
        body: birthdayBackText,
        header: 'Cumpleaños',
        id: 'birthday_info',
      },
      {
        body: `${siteConfig.contact.hours}\nWhatsApp: ${siteConfig.contact.whatsappDisplay}`,
        header: 'Visítanos',
        id: 'visit',
      }
    )

    return {
      accountId: this.#card.publicCode,
      accountName: this.#card.accountName,
      barcode: {
        type: googleWalletEnum.qrCode,
        value: this.#card.publicCode,
      },
      classId: this.#classId,
      heroImage: {
        contentDescription: {
          defaultValue: {
            language: 'es-MX',
            value: `Progreso: ${shownStamps} de ${goal} sellos`,
          },
        },
        sourceUri: {
          uri: `${this.#stripBaseUrl}/api/wallet/strip?stamps=${this.#card.stampCount}&perReward=${perReward}`,
        },
      },
      id: this.objectId(),
      linksModuleData: {
        uris: [
          {
            description: 'Invitar a un amigo',
            id: 'referral_link',
            uri: this.#card.referralUrl,
          },
          {
            description: 'WhatsApp',
            id: 'whatsapp_link',
            uri: siteConfig.contact.whatsappUrl,
          },
        ],
      },
      loyaltyPoints: {
        balance: {
          string: `${shownStamps} de ${goal}`,
        },
        label: 'Sellos',
      },
      merchantLocations: [this.#merchantLocation()],
      secondaryLoyaltyPoints: nextReward.ready
        ? { balance: { string: 'Listo' }, label: 'Premio' }
        : {
            balance: { string: String(nextReward.remaining) },
            label: 'Te faltan',
          },
      state:
        this.#card.status === 'voided'
          ? googleWalletEnum.inactiveState
          : googleWalletEnum.activeState,
      textModulesData,
    }
  }

  /** Returns the stable issuer-qualified object ID for this card. */
  objectId(): string {
    return `${this.#issuerId}.${this.#card.cardId}`
  }

  /** Builds one supported MerchantLocation entry. */
  #merchantLocation(): { latitude: number; longitude: number } {
    return {
      latitude: this.#card.storeLatitude,
      longitude: this.#card.storeLongitude,
    }
  }
}
