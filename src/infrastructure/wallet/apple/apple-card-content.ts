import { siteConfig } from '@/config/site'
import type { WalletCard } from '@/domain/loyalty/wallet-provider'

export type AppleCardField = {
  changeMessage?: string
  key: string
  label: string
  value: string
}

export type AppleCardContent = {
  backFields: AppleCardField[]
  barcodeMessage: string
  description: string
  headerFields: AppleCardField[]
  logoText: string
  organizationName: string
  secondaryFields: AppleCardField[]
}

/**
 * Builds the shared texts used by both Apple Wallet providers.
 *
 * @param card - Trusted card presentation data.
 */
export function buildAppleCardContent(card: WalletCard): AppleCardContent {
  const rewardField: AppleCardField =
    card.stampCount >= card.stampsRequired
      ? {
          changeMessage: '%@: tu brownie de regalo te espera.',
          key: 'reward',
          label: 'PREMIO',
          value: 'Listo para canjear',
        }
      : {
          key: 'reward',
          label: 'PREMIO',
          value: card.rewardText,
        }
  const secondaryFields: AppleCardField[] = [
    {
      key: 'customer',
      label: 'CLIENTE',
      value: card.accountName,
    },
    rewardField,
  ]
  if (card.birthdayPromoActive) {
    secondaryFields[1] = {
      changeMessage: '¡Feliz cumple! %@ esta semana.',
      key: 'birthday_promotion',
      label: 'CUMPLEAÑOS',
      value: 'Promo especial',
    }
  }

  return {
    backFields: [
      {
        key: 'referral',
        label: 'INVITA A UN AMIGO',
        value: card.referralUrl,
      },
      {
        key: 'member',
        label: 'CLIENTE',
        value: `${card.accountName} · ${card.publicCode}`,
      },
    ],
    barcodeMessage: card.publicCode,
    description: `Tarjeta de lealtad de ${siteConfig.name}`,
    headerFields: [
      {
        changeMessage: '¡Un brownie más! Llevas %@.',
        key: 'stamps',
        label: 'SELLOS',
        value: `${card.stampCount}/${card.stampsRequired}`,
      },
    ],
    logoText: siteConfig.name,
    organizationName: siteConfig.name,
    secondaryFields,
  }
}

/**
 * Draws stamp progress with text so WalletWallet can stay on its Free plan.
 *
 * @param card - Trusted card presentation data.
 */
export function formatStampProgress(card: WalletCard): string {
  const goal = Math.max(1, card.stampsRequired)
  const earned = Math.min(Math.max(0, card.stampCount), goal)
  if (goal > 12) {
    return `●×${earned}  ○×${Math.max(0, goal - earned)}`
  }
  const pending = Math.max(0, goal - earned - 1)
  return `${'●'.repeat(earned)}${'○'.repeat(pending)}🎁`
}
