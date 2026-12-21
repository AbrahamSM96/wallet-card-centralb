import { siteConfig } from '@/config/site'
import {
  cardGoal,
  nextRedeemableReward,
  stampsUntilNextReward,
} from '@/domain/loyalty/reward-plan'
import type { WalletCard } from '@/domain/loyalty/wallet-provider'

export const birthdayBackText = `Registra tu fecha de cumpleaños para recibir una promo especial en tu semana. Si no la registraste, mándanos WhatsApp al ${siteConfig.contact.whatsappDisplay} para agregarla.`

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
  const goal = cardGoal(card.stampsPerReward)
  const rewardField: AppleCardField = buildRewardField(card)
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
        key: 'how_it_works',
        label: 'CÓMO FUNCIONA',
        value: describeRewardPlan(card),
      },
      {
        key: 'referral',
        label: 'INVITA A UN AMIGO',
        value: card.referralUrl,
      },
      {
        key: 'birthday',
        label: 'CUMPLEAÑOS',
        value: birthdayBackText,
      },
      {
        key: 'visit',
        label: 'VISÍTANOS',
        value: `${siteConfig.contact.hours}\nWhatsApp: ${siteConfig.contact.whatsappDisplay}`,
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
        value: `${Math.min(card.stampCount, goal)}/${goal}`,
      },
    ],
    logoText: siteConfig.name,
    organizationName: siteConfig.name,
    secondaryFields,
  }
}

/**
 * Explains how stamps turn into both rewards.
 *
 * @param card - Trusted card presentation data.
 */
export function describeRewardPlan(card: WalletCard): string {
  const perReward = card.stampsPerReward
  return `Muestra tu código QR en cada compra para sumar un sello. Con ${perReward} sellos ganas ${card.firstRewardText}. Con otros ${perReward} sellos ganas ${card.rewardText}.`
}

/**
 * Describes the reward that is ready now, or the next one still pending.
 *
 * @param card - Trusted card presentation data.
 */
export function describeNextReward(card: WalletCard): {
  ready: boolean
  remaining: number
  text: string
} {
  const progress = {
    firstRewardRedeemed: card.firstRewardRedeemed,
    stampCount: card.stampCount,
    stampsPerReward: card.stampsPerReward,
  }
  const ready = nextRedeemableReward(progress)
  if (ready) {
    return {
      ready: true,
      remaining: 0,
      text: ready === 1 ? card.firstRewardText : card.rewardText,
    }
  }
  return {
    ready: false,
    remaining: stampsUntilNextReward(progress),
    text:
      card.stampCount < card.stampsPerReward
        ? card.firstRewardText
        : card.rewardText,
  }
}

/**
 * Builds the secondary reward field from the next reward state.
 *
 * @param card - Trusted card presentation data.
 */
function buildRewardField(card: WalletCard): AppleCardField {
  const reward = describeNextReward(card)
  return reward.ready
    ? {
        changeMessage: '¡Premio listo! %@',
        key: 'reward',
        label: 'PREMIO LISTO',
        value: reward.text,
      }
    : {
        key: 'reward',
        label: `PREMIO EN ${reward.remaining}`,
        value: reward.text,
      }
}

/**
 * Draws stamp progress with text so WalletWallet can stay on its Free plan.
 *
 * Each row shows its purchases followed by the gift it unlocks.
 *
 * @param card - Trusted card presentation data.
 */
export function formatStampProgress(card: WalletCard): string {
  const perReward = Math.max(1, card.stampsPerReward)
  const earned = Math.min(Math.max(0, card.stampCount), cardGoal(perReward))
  return `${formatProgressRow(earned, 0, perReward)} ${formatProgressRow(earned, perReward, perReward)}`
}

/**
 * Draws one row of purchases followed by the gift it unlocks.
 *
 * @param earned - Stamps shown on the card.
 * @param offset - Stamps that belong to earlier rows.
 * @param perReward - Purchases needed for each reward.
 */
function formatProgressRow(
  earned: number,
  offset: number,
  perReward: number
): string {
  const filled = Math.min(perReward, Math.max(0, earned - offset))
  return `${'●'.repeat(filled)}${'○'.repeat(perReward - filled)}🎁`
}
