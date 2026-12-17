import { db } from '@/infrastructure/db/client'
import { cards, customers, settings } from '@/infrastructure/db/schema'
import { and, count, eq, gt, ne, sql } from 'drizzle-orm'

export type PublicRegistrationSettings = {
  enabled: boolean
  firstRewardText: string
  rewardText: string
  stampsPerReward: number
}

/**
 * Reports whether a public referral code belongs to a current card.
 *
 * @param publicCode - Human-readable referral card code.
 */
export async function hasActiveReferralCard(
  publicCode: string
): Promise<boolean> {
  const rows = await db
    .select({ id: cards.id })
    .from(cards)
    .where(
      and(
        eq(cards.publicCode, publicCode.toUpperCase()),
        ne(cards.status, 'voided')
      )
    )
    .limit(1)
  return rows.length > 0
}

/** Returns the purchases per reward used by referral previews. */
export async function getPublicStampsPerReward(): Promise<number> {
  const rows = await db
    .select({ value: settings.stampsPerReward })
    .from(settings)
    .where(eq(settings.id, 1))
    .limit(1)
  return rows[0]?.value ?? 4
}

/** Returns the public registration switch and loyalty preview content. */
export async function getPublicRegistrationSettings(): Promise<PublicRegistrationSettings> {
  const rows = await db
    .select({
      enabled: settings.publicRegistrationEnabled,
      firstRewardText: settings.firstRewardText,
      rewardText: settings.rewardText,
      stampsPerReward: settings.stampsPerReward,
    })
    .from(settings)
    .where(eq(settings.id, 1))
    .limit(1)
  return (
    rows[0] ?? {
      enabled: false,
      firstRewardText: 'un premio',
      rewardText: 'un premio',
      stampsPerReward: 4,
    }
  )
}

/**
 * Reports whether public registrations reached the rolling one-hour cap.
 *
 * @param maximum - Maximum recent public customers allowed.
 */
export async function hasReachedPublicRegistrationLimit(
  maximum: number
): Promise<boolean> {
  const rows = await db
    .select({ value: count() })
    .from(customers)
    .where(
      and(
        eq(customers.registrationSource, 'public'),
        gt(customers.createdAt, sql<Date>`now() - interval '1 hour'`)
      )
    )
  return Number(rows[0]?.value ?? 0) >= maximum
}
