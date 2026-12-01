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
  colorPreset: 'dark'
  description: string
  headerFields: WalletWalletField[]
  logoText: string
  organizationName: string
  primaryFields: WalletWalletField[]
  secondaryFields: WalletWalletField[]
  sharingProhibited: true
}

type WalletWalletPassBuilderInput = {
  appUrl: string
  card: WalletCard
}

/** Builds the WalletWallet JSON body for an Apple Wallet pass. */
export class WalletWalletPassBuilder {
  readonly #appUrl: string
  readonly #card: WalletCard

  /**
   * Creates a builder from trusted card data.
   *
   * @param input - Card presentation and public app URL.
   * @param input.appUrl - Public application URL.
   * @param input.card - Trusted wallet card data.
   */
  constructor({ appUrl, card }: WalletWalletPassBuilderInput) {
    this.#appUrl = appUrl.replace(/\/$/, '')
    this.#card = card
  }

  /** Builds a complete WalletWallet pass body with stable field positions. */
  build(): WalletWalletPassBody {
    const content = buildAppleCardContent(this.#card)
    return {
      backFields: [
        ...content.backFields.map(toWalletWalletField),
        {
          label: 'AVISO DE PRIVACIDAD',
          value: `${this.#appUrl}/privacidad`,
        },
      ],
      barcodeAltText: content.barcodeMessage,
      barcodeFormat: 'QR',
      barcodeValue: content.barcodeMessage,
      colorPreset: 'dark',
      description: content.description,
      headerFields: content.headerFields.map(toWalletWalletField),
      logoText: content.logoText,
      organizationName: content.organizationName,
      primaryFields: [{ value: formatStampProgress(this.#card) }],
      secondaryFields: content.secondaryFields.map(toWalletWalletField),
      sharingProhibited: true,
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
