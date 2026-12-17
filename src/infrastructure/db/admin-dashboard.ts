import type { CustomerRegistrationSource } from '@/domain/loyalty/types'
import { db } from '@/infrastructure/db/client'
import {
  appleRegistrations,
  cards,
  customers,
  redemptions,
  referrals,
  settings,
  stamps,
  walletSyncStatus,
} from '@/infrastructure/db/schema'
import { normalizeCustomerSearch } from '@/lib/customer-search'
import {
  and,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  ne,
  or,
  sql,
} from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'

const referredCustomers = alias(customers, 'referred_customers')

export type AdminCounts = {
  activeCards: number
  customers: number
  flaggedCards: number
}

export type WalletSyncNotice = {
  basicModeActive: boolean
  quotaResetDate: string | null
}

export type AdminCardCodeMatch = {
  customerId: string
  status: 'active' | 'flagged' | 'voided'
}

export type CustomerSummary = {
  cardId: string | null
  email: string | null
  id: string
  isDraft: boolean
  name: string
  phone: string
  publicCode: string | null
  registrationSource: CustomerRegistrationSource
  stampCount: number
  status: 'active' | 'flagged' | 'voided' | null
}

export type CustomerDetail = {
  appleDevices: Array<{
    createdAt: Date
    deviceLibraryId: string
  }>
  birthday: string | null
  card: {
    claimedAt: Date | null
    firstRewardRedeemed: boolean
    id: string
    platform: 'apple' | 'google' | null
    publicCode: string
    stampCount: number
    status: 'active' | 'flagged' | 'voided'
  } | null
  deactivatedAt: Date | null
  email: string | null
  id: string
  /** Created from an order and still without a wallet card. */
  isDraft: boolean
  name: string
  phone: string
  privacyAcceptedAt: Date | null
  redemptions: Array<{
    createdAt: Date
    id: string
    rewardLevel: number
    stampsUsed: number
  }>
  stamps: Array<{
    createdAt: Date
    id: string
    note: string | null
    orderNumber: string | null
    source: 'manual' | 'order' | 'referral_bonus'
  }>
}

export type ReferralSummary = {
  createdAt: Date
  id: string
  referredName: string
  referrerPublicCode: string
  rewardSkippedReason: string | null
  rewardedAt: Date | null
}

export type FlaggedCardSummary = {
  customerId: string
  customerName: string
  phone: string
  publicCode: string
  stampCount: number
}

export type AdminSettings = {
  birthdayPromoText: string
  firstRewardText: string
  minMarginPercent: number
  overheadPercent: number
  publicRegistrationEnabled: boolean
  rewardText: string
  stampsPerReward: number
  storeLatitude: number
  storeLongitude: number
  storeName: string
  storeRelevantText: string
}

export type SettingsWalletCard = {
  id: string
  platform: 'apple' | 'google'
}

/** Returns the compact metrics shown on the mobile dashboard. */
export async function getAdminCounts(): Promise<AdminCounts> {
  const [customerRows, activeCardRows, flaggedCardRows] = await Promise.all([
    db
      .select({ value: count() })
      .from(customers)
      .where(isNull(customers.deactivatedAt)),
    db.select({ value: count() }).from(cards).where(ne(cards.status, 'voided')),
    db
      .select({ value: count() })
      .from(cards)
      .where(eq(cards.status, 'flagged')),
  ])

  return {
    activeCards: Number(activeCardRows[0]?.value ?? 0),
    customers: Number(customerRows[0]?.value ?? 0),
    flaggedCards: Number(flaggedCardRows[0]?.value ?? 0),
  }
}

/** Returns active WalletWallet plan and quota notices for the dashboard. */
export async function getWalletSyncNotice(): Promise<WalletSyncNotice> {
  const rows = await db
    .select({
      basicModeActive: walletSyncStatus.basicModeActive,
      quotaResetDate: walletSyncStatus.quotaResetDate,
    })
    .from(walletSyncStatus)
    .where(eq(walletSyncStatus.provider, 'apple'))
    .limit(1)
  return {
    basicModeActive: rows[0]?.basicModeActive ?? false,
    quotaResetDate: rows[0]?.quotaResetDate ?? null,
  }
}

/**
 * Resolves a canonical public code to the owning customer and card status.
 *
 * @param publicCode - Canonical `CB-XXXX` card code.
 */
export async function findCardByPublicCode(
  publicCode: string
): Promise<AdminCardCodeMatch | null> {
  const rows = await db
    .select({ customerId: cards.customerId, status: cards.status })
    .from(cards)
    .where(eq(cards.publicCode, publicCode))
    .limit(1)
  return rows[0] ?? null
}

export type CustomerListState = 'activos' | 'borradores' | 'desactivados'

/** Maximum customers returned by one search. */
export const CUSTOMER_SEARCH_LIMIT = 50

/**
 * Searches customers by name, phone, or current public card code.
 *
 * @param query - Free-text search query.
 * @param state - Active, draft (no birthday yet), or deactivated customers.
 */
export async function searchCustomers(
  query: string,
  state: CustomerListState = 'activos'
): Promise<CustomerSummary[]> {
  const normalizedQuery = query.trim()
  const { escapedQuery, phoneDigits } = normalizeCustomerSearch(normalizedQuery)
  const pattern = `%${escapedQuery}%`
  const matchesQuery = normalizedQuery
    ? or(
        ilike(customers.name, pattern),
        ilike(customers.phone, pattern),
        ilike(cards.publicCode, pattern),
        phoneDigits
          ? ilike(
              sql<string>`regexp_replace(${customers.phone}, '[^0-9]', '', 'g')`,
              `%${phoneDigits}%`
            )
          : undefined
      )
    : undefined
  const matchesState =
    state === 'desactivados'
      ? isNotNull(customers.deactivatedAt)
      : and(
          isNull(customers.deactivatedAt),
          state === 'borradores'
            ? and(eq(customers.registrationSource, 'order'), isNull(cards.id))
            : undefined
        )

  const rows = await db
    .select({
      cardId: cards.id,
      email: customers.email,
      id: customers.id,
      isDraft: sql<boolean>`${customers.registrationSource} = 'order' and ${cards.id} is null`,
      name: customers.name,
      phone: customers.phone,
      publicCode: cards.publicCode,
      registrationSource: customers.registrationSource,
      stampCount: cards.stampCount,
      status: cards.status,
    })
    .from(customers)
    .leftJoin(
      cards,
      and(eq(cards.customerId, customers.id), ne(cards.status, 'voided'))
    )
    .where(and(matchesState, matchesQuery))
    .orderBy(customers.name)
    .limit(CUSTOMER_SEARCH_LIMIT)

  return rows.map((row) => ({
    ...row,
    stampCount: row.stampCount ?? 0,
  }))
}

/**
 * Loads one customer, current card, and ledger history.
 *
 * @param customerId - Customer identifier.
 */
export async function getCustomerDetail(
  customerId: string
): Promise<CustomerDetail | null> {
  const customerRows = await db
    .select()
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1)
  const customer = customerRows[0]
  if (!customer) return null

  const [cardRows, stampRows, redemptionRows, appleDeviceRows] =
    await Promise.all([
      db
        .select({
          claimedAt: cards.claimedAt,
          firstRewardRedeemed: cards.firstRewardRedeemed,
          id: cards.id,
          platform: cards.platform,
          publicCode: cards.publicCode,
          stampCount: cards.stampCount,
          status: cards.status,
        })
        .from(cards)
        .where(
          and(eq(cards.customerId, customerId), ne(cards.status, 'voided'))
        )
        .limit(1),
      db
        .select({
          createdAt: stamps.createdAt,
          id: stamps.id,
          note: stamps.note,
          orderNumber: stamps.orderNumber,
          source: stamps.source,
        })
        .from(stamps)
        .innerJoin(cards, eq(stamps.cardId, cards.id))
        .where(eq(cards.customerId, customerId))
        .orderBy(desc(stamps.createdAt)),
      db
        .select({
          createdAt: redemptions.createdAt,
          id: redemptions.id,
          rewardLevel: redemptions.rewardLevel,
          stampsUsed: redemptions.stampsUsed,
        })
        .from(redemptions)
        .innerJoin(cards, eq(redemptions.cardId, cards.id))
        .where(eq(cards.customerId, customerId))
        .orderBy(desc(redemptions.createdAt)),
      db
        .select({
          createdAt: appleRegistrations.createdAt,
          deviceLibraryId: appleRegistrations.deviceLibraryId,
        })
        .from(appleRegistrations)
        .innerJoin(cards, eq(appleRegistrations.cardId, cards.id))
        .where(
          and(eq(cards.customerId, customerId), ne(cards.status, 'voided'))
        )
        .orderBy(appleRegistrations.createdAt),
    ])

  return {
    appleDevices: appleDeviceRows,
    birthday: customer.birthday,
    card: cardRows[0] ?? null,
    deactivatedAt: customer.deactivatedAt,
    email: customer.email,
    id: customer.id,
    isDraft: customer.registrationSource === 'order' && !cardRows[0],
    name: customer.name,
    phone: customer.phone,
    privacyAcceptedAt: customer.privacyAcceptedAt,
    redemptions: redemptionRows,
    stamps: stampRows,
  }
}

/**
 * Returns the trusted customer phone associated with a card.
 *
 * @param cardId - Card identifier supplied by an authenticated action.
 */
export async function getCustomerPhoneByCardId(
  cardId: string
): Promise<string | null> {
  const rows = await db
    .select({ phone: customers.phone })
    .from(cards)
    .innerJoin(customers, eq(cards.customerId, customers.id))
    .where(eq(cards.id, cardId))
    .limit(1)
  return rows[0]?.phone ?? null
}

/**
 * Returns a trusted customer phone for replacement-card delivery.
 *
 * @param customerId - Customer identifier supplied by an authenticated action.
 */
export async function getCustomerPhone(
  customerId: string
): Promise<string | null> {
  const rows = await db
    .select({ phone: customers.phone })
    .from(customers)
    .where(eq(customers.id, customerId))
    .limit(1)
  return rows[0]?.phone ?? null
}

/** Returns the most recent referrals for administrative review. */
export async function listReferrals(): Promise<ReferralSummary[]> {
  const rows = await db
    .select({
      createdAt: referrals.createdAt,
      id: referrals.id,
      referredName: referredCustomers.name,
      referrerPublicCode: cards.publicCode,
      rewardSkippedReason: referrals.rewardSkippedReason,
      rewardedAt: referrals.rewardedAt,
    })
    .from(referrals)
    .innerJoin(cards, eq(referrals.referrerCardId, cards.id))
    .innerJoin(
      referredCustomers,
      eq(referrals.referredCustomerId, referredCustomers.id)
    )
    .orderBy(desc(referrals.createdAt))
    .limit(100)

  return rows
}

/** Returns every card marked for possible multi-device misuse. */
export async function listFlaggedCards(): Promise<FlaggedCardSummary[]> {
  return db
    .select({
      customerId: customers.id,
      customerName: customers.name,
      phone: customers.phone,
      publicCode: cards.publicCode,
      stampCount: cards.stampCount,
    })
    .from(cards)
    .innerJoin(customers, eq(cards.customerId, customers.id))
    .where(eq(cards.status, 'flagged'))
    .orderBy(customers.name)
}

/** Returns the single editable settings row. */
export async function getAdminSettings(): Promise<AdminSettings | null> {
  const rows = await db
    .select({
      birthdayPromoText: settings.birthdayPromoText,
      firstRewardText: settings.firstRewardText,
      minMarginPercent: settings.minMarginPercent,
      overheadPercent: settings.overheadPercent,
      publicRegistrationEnabled: settings.publicRegistrationEnabled,
      rewardText: settings.rewardText,
      stampsPerReward: settings.stampsPerReward,
      storeLatitude: settings.storeLatitude,
      storeLongitude: settings.storeLongitude,
      storeName: settings.storeName,
      storeRelevantText: settings.storeRelevantText,
    })
    .from(settings)
    .where(eq(settings.id, 1))
    .limit(1)
  return rows[0] ?? null
}

/**
 * Updates all administrator-editable settings in one statement.
 *
 * @param input - Validated settings values.
 */
export async function updateAdminSettings(
  input: AdminSettings
): Promise<SettingsWalletCard[]> {
  return db.transaction(async (transaction) => {
    await transaction.update(settings).set(input).where(eq(settings.id, 1))
    const updatedAt = new Date()
    const rows = await transaction
      .update(cards)
      .set({ updatedAt })
      .where(and(isNotNull(cards.platform), ne(cards.status, 'voided')))
      .returning({ id: cards.id, platform: cards.platform })
    return rows.filter(
      (card): card is SettingsWalletCard => card.platform !== null
    )
  })
}
