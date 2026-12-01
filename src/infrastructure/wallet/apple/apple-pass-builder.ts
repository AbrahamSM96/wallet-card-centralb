import type { WalletCard } from '@/domain/loyalty/wallet-provider'

import {
  type AppleCardField,
  buildAppleCardContent,
} from './apple-card-content'

export type ApplePassJson = {
  authenticationToken: string
  backgroundColor: string
  barcodes: Array<{
    format: 'PKBarcodeFormatQR'
    message: string
    messageEncoding: 'iso-8859-1'
  }>
  description: string
  foregroundColor: string
  formatVersion: 1
  labelColor: string
  locations: Array<{
    latitude: number
    longitude: number
    relevantText: string
  }>
  logoText: string
  organizationName: string
  passTypeIdentifier: string
  serialNumber: string
  sharingProhibited: true
  storeCard: {
    backFields: AppleCardField[]
    headerFields: AppleCardField[]
    secondaryFields: AppleCardField[]
  }
  teamIdentifier: string
  voided: boolean
  webServiceURL: string
}

type ApplePassBuilderInput = {
  appUrl: string
  card: WalletCard
  passTypeIdentifier: string
  teamIdentifier: string
}

/** Builds the current Apple Wallet `pass.json` for a store card. */
export class ApplePassBuilder {
  readonly #appUrl: string
  readonly #card: WalletCard
  readonly #passTypeIdentifier: string
  readonly #teamIdentifier: string

  /**
   * Creates a builder from trusted card and issuer data.
   *
   * @param input - Card presentation and Apple identifiers.
   * @param input.appUrl - Public application URL.
   * @param input.card - Trusted wallet card data.
   * @param input.passTypeIdentifier - Registered Apple pass type identifier.
   * @param input.teamIdentifier - Apple Developer team identifier.
   */
  constructor({
    appUrl,
    card,
    passTypeIdentifier,
    teamIdentifier,
  }: ApplePassBuilderInput) {
    this.#appUrl = appUrl.replace(/\/$/, '')
    this.#card = card
    this.#passTypeIdentifier = passTypeIdentifier
    this.#teamIdentifier = teamIdentifier
  }

  /** Builds `pass.json` without deprecated temporal relevance fields. */
  build(): ApplePassJson {
    if (!this.#card.appleAuthToken) {
      throw new Error('Apple authentication token is missing for the card')
    }

    const content = buildAppleCardContent(this.#card)
    return {
      authenticationToken: this.#card.appleAuthToken,
      backgroundColor: 'rgb(20, 17, 16)',
      barcodes: [
        {
          format: 'PKBarcodeFormatQR',
          message: content.barcodeMessage,
          messageEncoding: 'iso-8859-1',
        },
      ],
      description: content.description,
      foregroundColor: 'rgb(255, 255, 255)',
      formatVersion: 1,
      labelColor: 'rgb(224, 165, 102)',
      locations: [
        {
          latitude: this.#card.storeLatitude,
          longitude: this.#card.storeLongitude,
          relevantText: this.#card.storeRelevantText,
        },
      ],
      logoText: content.logoText,
      organizationName: content.organizationName,
      passTypeIdentifier: this.#passTypeIdentifier,
      serialNumber: this.#card.cardId,
      sharingProhibited: true,
      storeCard: {
        backFields: content.backFields,
        headerFields: content.headerFields,
        secondaryFields: content.secondaryFields,
      },
      teamIdentifier: this.#teamIdentifier,
      voided: this.#card.status === 'voided',
      webServiceURL: `${this.#appUrl}/api/apple`,
    }
  }
}
