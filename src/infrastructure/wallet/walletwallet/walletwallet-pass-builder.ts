import type { WalletCard } from '@/domain/loyalty/wallet-provider'
import {
  type AppleCardField,
  buildAppleCardContent,
  formatStampProgress,
} from '@/infrastructure/wallet/apple/apple-card-content'

type WalletWalletField = {
  changeMessage?: string
  label?: string
  value: string
}

export type WalletWalletPassBody = {
  backFields: WalletWalletField[]
  barcodeAltText: string
  barcodeFormat: 'QR'
  barcodeValue: string
  color?: '#141110'
  colorPreset?: 'dark'
  description: string
  headerFields: WalletWalletField[]
  iconURL?: string
  locations?: Array<{
    latitude: number
    longitude: number
    relevantText: string
  }>
  logoText: string
  logoURL?: string
  organizationName: string
  primaryFields?: WalletWalletField[]
  secondaryFields: WalletWalletField[]
  sharingProhibited: true
  stripURL?: string
}

type WalletWalletPassBuilderInput = {
  appUrl: string
  card: WalletCard
  proFeatures?: boolean
}

/** Builds the WalletWallet JSON body for an Apple Wallet pass. */
export class WalletWalletPassBuilder {
  readonly #appUrl: string
  readonly #card: WalletCard
  readonly #proFeatures: boolean

  /**
   * Creates a builder from trusted card data.
   *
   * @param input - Card presentation and public app URL.
   * @param input.appUrl - Public application URL.
   * @param input.card - Trusted wallet card data.
   * @param input.proFeatures - Whether to include trial/Pro presentation.
   */
  constructor({
    appUrl,
    card,
    proFeatures = true,
  }: WalletWalletPassBuilderInput) {
    this.#appUrl = appUrl.replace(/\/$/, '')
    this.#card = card
    this.#proFeatures = proFeatures
  }

  /** Builds a complete WalletWallet pass body with stable field positions. */
  build(): WalletWalletPassBody {
    const content = buildAppleCardContent(this.#card)
    const baseBody = {
      backFields: [
        ...content.backFields.map(toWalletWalletField),
        {
          label: 'AVISO DE PRIVACIDAD',
          value: `${this.#appUrl}/privacidad`,
        },
      ],
      barcodeAltText: content.barcodeMessage,
      barcodeFormat: 'QR' as const,
      barcodeValue: content.barcodeMessage,
      description: content.description,
      headerFields: content.headerFields.map(toWalletWalletField),
      logoText: content.logoText,
      organizationName: content.organizationName,
      secondaryFields: content.secondaryFields.map(toWalletWalletField),
      sharingProhibited: true as const,
    }
    if (!this.#proFeatures) {
      return {
        ...baseBody,
        colorPreset: 'dark',
        primaryFields: [{ value: formatStampProgress(this.#card) }],
      }
    }
    return {
      ...baseBody,
      color: '#141110',
      iconURL: `${this.#appUrl}/brand/apple-icon@3x.png`,
      locations: [
        {
          latitude: this.#card.storeLatitude,
          longitude: this.#card.storeLongitude,
          relevantText: this.#card.storeRelevantText,
        },
      ],
      logoURL: `${this.#appUrl}/brand/apple-logo-square@3x.png`,
      stripURL: `${this.#appUrl}/api/wallet/strip?stamps=${this.#card.stampCount}&perReward=${this.#card.stampsPerReward}&size=walletwallet`,
    }
  }
}

/**
 * Drops native-only field keys while keeping labels and change messages.
 *
 * @param field - Shared Apple card field.
 */
function toWalletWalletField(field: AppleCardField): WalletWalletField {
  return {
    ...(field.changeMessage ? { changeMessage: field.changeMessage } : {}),
    label: field.label,
    value: field.value,
  }
}
