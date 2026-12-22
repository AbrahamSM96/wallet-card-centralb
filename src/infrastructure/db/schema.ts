import type { AuthEventKind } from '@/domain/auth/login-policy'
import type { ProductCategory } from '@/domain/catalog/product'
import type { BaseUnit, PurchaseUnit, SupplyKind } from '@/domain/costing/types'
import type { InboxErrorCode } from '@/domain/inbox/errors'
import type {
  ConversationChannel,
  DraftStatus,
  IntegrationKey,
  MessageDirection,
  MessageKind,
  OrderExtraction,
} from '@/domain/inbox/types'
import type { CustomerRegistrationSource } from '@/domain/loyalty/types'
import type {
  OrderChannel,
  OrderFulfillment,
  OrderItemAttributes,
  OrderStatus,
  PaymentKind,
  PaymentMethod,
} from '@/domain/orders/types'
import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  customType,
  date,
  doublePrecision,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgSequence,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'

/**
 * Postgres `time` column that the app sees as 'HH:MM'.
 *
 * Postgres returns 'HH:MM:SS'; seconds are dropped on read.
 */
const timeOfDay = customType<{ data: string; driverData: string }>({
  /** Postgres column type. */
  dataType: (): string => 'time',
  /**
   * Trims 'HH:MM:SS' to 'HH:MM'.
   *
   * @param value - Raw driver value.
   */
  fromDriver: (value: string): string => value.slice(0, 5),
})

export const cardPlatform = pgEnum('card_platform', ['apple', 'google'])
export const cardStatus = pgEnum('card_status', ['active', 'flagged', 'voided'])
export const stampSource = pgEnum('stamp_source', [
  'manual',
  'order',
  'referral_bonus',
])

export const admins = pgTable('admins', {
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  email: text('email').notNull().unique(),
  id: uuid('id').defaultRandom().primaryKey(),
  passwordHash: text('password_hash').notNull(),
})

export const adminSessions = pgTable(
  'admin_sessions',
  {
    adminId: uuid('admin_id')
      .notNull()
      .references(() => admins.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    ip: text('ip').notNull(),
    revokedAt: timestamp('revoked_at', { withTimezone: true }),
    userAgent: text('user_agent'),
  },
  (table) => [index('admin_sessions_admin_id_index').on(table.adminId)]
)

export const authEvents = pgTable(
  'auth_events',
  {
    adminId: uuid('admin_id').references(() => admins.id, {
      onDelete: 'set null',
    }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    email: text('email').notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    ip: text('ip').notNull(),
    kind: text('kind').$type<AuthEventKind>().notNull(),
    userAgent: text('user_agent'),
  },
  (table) => [
    index('auth_events_email_created_at_index').on(
      table.email,
      table.createdAt
    ),
    index('auth_events_ip_created_at_index').on(table.ip, table.createdAt),
    check(
      'auth_events_kind_check',
      sql`${table.kind} IN ('login_success', 'login_failure', 'login_blocked', 'logout')`
    ),
  ]
)

export const settings = pgTable(
  'settings',
  {
    birthdayPromoText: text('birthday_promo_text').notNull(),
    firstRewardText: text('first_reward_text').notNull(),
    id: integer('id').default(1).primaryKey(),
    minMarginPercent: numeric('min_margin_percent', {
      mode: 'number',
      precision: 5,
      scale: 2,
    })
      .default(40)
      .notNull(),
    overheadPercent: numeric('overhead_percent', {
      mode: 'number',
      precision: 5,
      scale: 2,
    })
      .default(0)
      .notNull(),
    publicRegistrationEnabled: boolean('public_registration_enabled')
      .default(true)
      .notNull(),
    rewardText: text('reward_text').notNull(),
    stampsPerReward: integer('stamps_per_reward').default(4).notNull(),
    storeLatitude: doublePrecision('store_latitude').notNull(),
    storeLongitude: doublePrecision('store_longitude').notNull(),
    storeName: text('store_name').notNull(),
    storeRelevantText: text('store_relevant_text').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    check('settings_single_row_check', sql`${table.id} = 1`),
    check(
      'settings_min_margin_percent_check',
      sql`${table.minMarginPercent} >= 0 AND ${table.minMarginPercent} <= 100`
    ),
    check(
      'settings_overhead_percent_check',
      sql`${table.overheadPercent} >= 0 AND ${table.overheadPercent} <= 100`
    ),
  ]
)

export const products = pgTable(
  'products',
  {
    active: boolean('active').default(true).notNull(),
    category: text('category').$type<ProductCategory>().notNull(),
    costCents: integer('cost_cents'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    description: text('description').default('').notNull(),
    emoji: text('emoji'),
    featured: boolean('featured').default(false).notNull(),
    fromColor: text('from_color'),
    id: text('id').primaryKey(),
    name: text('name').notNull(),
    priceCents: integer('price_cents').notNull(),
    sortOrder: integer('sort_order').notNull(),
    toColor: text('to_color'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('products_active_sort_order_index').on(table.active, table.sortOrder),
    check(
      'products_category_check',
      sql`${table.category} IN ('brownies', 'cheesecakes', 'cupcakes', 'pasteles', 'galletas')`
    ),
    check(
      'products_cost_cents_check',
      sql`${table.costCents} IS NULL OR ${table.costCents} >= 0`
    ),
    check('products_price_cents_check', sql`${table.priceCents} >= 0`),
  ]
)

export const supplies = pgTable(
  'supplies',
  {
    active: boolean('active').default(true).notNull(),
    baseUnit: text('base_unit').$type<BaseUnit>().notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    kind: text('kind').$type<SupplyKind>().notNull(),
    name: text('name').notNull().unique(),
    notes: text('notes'),
    purchasePriceCents: integer('purchase_price_cents').notNull(),
    purchaseQuantity: numeric('purchase_quantity', {
      mode: 'number',
      precision: 12,
      scale: 3,
    }).notNull(),
    purchaseUnit: text('purchase_unit').$type<PurchaseUnit>().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    check(
      'supplies_base_unit_check',
      sql`${table.baseUnit} IN ('g', 'ml', 'pc')`
    ),
    check(
      'supplies_kind_check',
      sql`${table.kind} IN ('ingredient', 'packaging', 'decoration', 'other')`
    ),
    check(
      'supplies_purchase_price_cents_check',
      sql`${table.purchasePriceCents} >= 0 AND ${table.purchasePriceCents} <= 100000000`
    ),
    check(
      'supplies_purchase_quantity_check',
      sql`${table.purchaseQuantity} > 0 AND ${table.purchaseQuantity} <= 999999999.999`
    ),
    check(
      'supplies_purchase_unit_check',
      sql`${table.purchaseUnit} IN ('kg', 'g', 'l', 'ml', 'pc')`
    ),
    check(
      'supplies_unit_compatibility_check',
      sql`(${table.baseUnit} = 'g' AND ${table.purchaseUnit} IN ('kg', 'g')) OR (${table.baseUnit} = 'ml' AND ${table.purchaseUnit} IN ('l', 'ml')) OR (${table.baseUnit} = 'pc' AND ${table.purchaseUnit} = 'pc')`
    ),
    index('supplies_kind_name_index').on(table.kind, table.name),
  ]
)

export const supplyPriceHistory = pgTable(
  'supply_price_history',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    purchasePriceCents: integer('purchase_price_cents').notNull(),
    purchaseQuantity: numeric('purchase_quantity', {
      mode: 'number',
      precision: 12,
      scale: 3,
    }).notNull(),
    purchaseUnit: text('purchase_unit').$type<PurchaseUnit>().notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    supplyId: uuid('supply_id')
      .notNull()
      .references(() => supplies.id, { onDelete: 'cascade' }),
  },
  (table) => [
    index('supply_price_history_supply_recorded_index').on(
      table.supplyId,
      table.recordedAt
    ),
  ]
)

export const preparations = pgTable(
  'preparations',
  {
    active: boolean('active').default(true).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull().unique(),
    notes: text('notes'),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    wastePercent: numeric('waste_percent', {
      mode: 'number',
      precision: 5,
      scale: 2,
    })
      .default(0)
      .notNull(),
    yieldLabel: text('yield_label').notNull(),
    yieldQuantity: numeric('yield_quantity', {
      mode: 'number',
      precision: 12,
      scale: 3,
    }).notNull(),
    yieldUnit: text('yield_unit').$type<BaseUnit>().notNull(),
  },
  (table) => [
    check(
      'preparations_waste_percent_check',
      sql`${table.wastePercent} >= 0 AND ${table.wastePercent} <= 90`
    ),
    check(
      'preparations_yield_quantity_check',
      sql`${table.yieldQuantity} > 0 AND ${table.yieldQuantity} <= 999999999.999`
    ),
    check(
      'preparations_yield_unit_check',
      sql`${table.yieldUnit} IN ('g', 'ml', 'pc')`
    ),
  ]
)

export const preparationItems = pgTable(
  'preparation_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    preparationId: uuid('preparation_id')
      .notNull()
      .references(() => preparations.id, { onDelete: 'cascade' }),
    quantity: numeric('quantity', {
      mode: 'number',
      precision: 12,
      scale: 3,
    }).notNull(),
    supplyId: uuid('supply_id')
      .notNull()
      .references(() => supplies.id),
  },
  (table) => [
    index('preparation_items_supply_id_index').on(table.supplyId),
    uniqueIndex('preparation_items_preparation_supply_unique').on(
      table.preparationId,
      table.supplyId
    ),
    check(
      'preparation_items_quantity_check',
      sql`${table.quantity} > 0 AND ${table.quantity} <= 999999999.999`
    ),
  ]
)

export const productRecipeItems = pgTable(
  'product_recipe_items',
  {
    id: uuid('id').defaultRandom().primaryKey(),
    preparationId: uuid('preparation_id').references(() => preparations.id),
    productId: text('product_id')
      .notNull()
      .references(() => products.id, { onDelete: 'cascade' }),
    quantity: numeric('quantity', {
      mode: 'number',
      precision: 12,
      scale: 3,
    }).notNull(),
    supplyId: uuid('supply_id').references(() => supplies.id),
  },
  (table) => [
    index('product_recipe_items_product_id_index').on(table.productId),
    index('product_recipe_items_supply_id_index').on(table.supplyId),
    index('product_recipe_items_preparation_id_index').on(table.preparationId),
    uniqueIndex('product_recipe_items_product_supply_unique')
      .on(table.productId, table.supplyId)
      .where(sql`${table.supplyId} IS NOT NULL`),
    uniqueIndex('product_recipe_items_product_preparation_unique')
      .on(table.productId, table.preparationId)
      .where(sql`${table.preparationId} IS NOT NULL`),
    check(
      'product_recipe_items_one_reference_check',
      sql`(CASE WHEN ${table.supplyId} IS NOT NULL THEN 1 ELSE 0 END + CASE WHEN ${table.preparationId} IS NOT NULL THEN 1 ELSE 0 END) = 1`
    ),
    check(
      'product_recipe_items_quantity_check',
      sql`${table.quantity} > 0 AND ${table.quantity} <= 999999999.999`
    ),
  ]
)

export const customers = pgTable(
  'customers',
  {
    // Optional: drafts from orders and admin sign-ups may not have it.
    birthday: date('birthday'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    deactivatedAt: timestamp('deactivated_at', { withTimezone: true }),
    email: text('email').unique(),
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    phone: text('phone').notNull().unique(),
    privacyAcceptedAt: timestamp('privacy_accepted_at', {
      withTimezone: true,
    }),
    registrationSource: text('registration_source')
      .$type<CustomerRegistrationSource>()
      .default('admin')
      .notNull(),
  },
  (table) => [
    check(
      'customers_registration_source_check',
      sql`${table.registrationSource} IN ('admin', 'order', 'referral', 'public')`
    ),
  ]
)

export const cards = pgTable(
  'cards',
  {
    appleAuthToken: text('apple_auth_token'),
    appleWalletSerial: text('apple_wallet_serial').unique(),
    claimedAt: timestamp('claimed_at', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    firstRewardRedeemed: boolean('first_reward_redeemed')
      .default(false)
      .notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    platform: cardPlatform('platform'),
    publicCode: text('public_code').notNull().unique(),
    stampCount: integer('stamp_count').default(0).notNull(),
    status: cardStatus('status').default('active').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('cards_customer_id_index').on(table.customerId),
    uniqueIndex('cards_customer_active_unique')
      .on(table.customerId)
      .where(sql`${table.status} <> 'voided'`),
  ]
)

export const claimTokens = pgTable(
  'claim_tokens',
  {
    cardId: uuid('card_id')
      .notNull()
      .references(() => cards.id),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    invalidatedAt: timestamp('invalidated_at', { withTimezone: true }),
    tokenHash: text('token_hash').notNull().unique(),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (table) => [index('claim_tokens_card_id_index').on(table.cardId)]
)

export const stamps = pgTable(
  'stamps',
  {
    cardId: uuid('card_id')
      .notNull()
      .references(() => cards.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdByAdminId: uuid('created_by_admin_id').references(() => admins.id),
    id: uuid('id').defaultRandom().primaryKey(),
    note: text('note'),
    orderNumber: text('order_number').unique(),
    source: stampSource('source').notNull(),
  },
  (table) => [index('stamps_card_id_index').on(table.cardId)]
)

export const redemptions = pgTable('redemptions', {
  cardId: uuid('card_id')
    .notNull()
    .references(() => cards.id),
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  createdByAdminId: uuid('created_by_admin_id')
    .notNull()
    .references(() => admins.id),
  id: uuid('id').defaultRandom().primaryKey(),
  rewardLevel: integer('reward_level').default(2).notNull(),
  stampsUsed: integer('stamps_used').notNull(),
})

export const referrals = pgTable('referrals', {
  createdAt: timestamp('created_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
  id: uuid('id').defaultRandom().primaryKey(),
  referredCustomerId: uuid('referred_customer_id')
    .notNull()
    .unique()
    .references(() => customers.id),
  referrerCardId: uuid('referrer_card_id')
    .notNull()
    .references(() => cards.id),
  rewardSkippedReason: text('reward_skipped_reason'),
  rewardedAt: timestamp('rewarded_at', { withTimezone: true }),
})

export const appleRegistrations = pgTable(
  'apple_registrations',
  {
    cardId: uuid('card_id')
      .notNull()
      .references(() => cards.id),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    deviceLibraryId: text('device_library_id').notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    pushToken: text('push_token').notNull(),
  },
  (table) => [
    uniqueIndex('apple_registration_device_card_unique').on(
      table.deviceLibraryId,
      table.cardId
    ),
  ]
)

export const walletSyncStatus = pgTable('wallet_sync_status', {
  basicModeActive: boolean('basic_mode_active').default(false).notNull(),
  provider: text('provider').primaryKey(),
  quotaResetDate: text('quota_reset_date'),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .$onUpdate(() => new Date())
    .notNull(),
})

export const birthdayNotifications = pgTable(
  'birthday_notifications',
  {
    clearedAt: timestamp('cleared_at', { withTimezone: true }),
    customerId: uuid('customer_id')
      .notNull()
      .references(() => customers.id),
    id: uuid('id').defaultRandom().primaryKey(),
    lastAttemptAt: timestamp('last_attempt_at', { withTimezone: true }),
    notifiedAt: timestamp('notified_at', { withTimezone: true }),
    year: integer('year').notNull(),
  },
  (table) => [
    uniqueIndex('birthday_notification_customer_year_unique').on(
      table.customerId,
      table.year
    ),
  ]
)

export const orderNumberSeq = pgSequence('order_number_seq', {
  increment: 1,
  startWith: 1,
})

export const orders = pgTable(
  'orders',
  {
    address: text('address'),
    calendarSyncedAt: timestamp('calendar_synced_at', { withTimezone: true }),
    cancelledAt: timestamp('cancelled_at', { withTimezone: true }),
    channel: text('channel').$type<OrderChannel>().notNull(),
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    contactName: text('contact_name').notNull(),
    contactPhone: text('contact_phone'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdByAdminId: uuid('created_by_admin_id').references(() => admins.id),
    customerId: uuid('customer_id').references(() => customers.id),
    deliveredAt: timestamp('delivered_at', { withTimezone: true }),
    deliveryDate: date('delivery_date', { mode: 'string' }).notNull(),
    deliveryTime: timeOfDay('delivery_time'),
    discountCents: integer('discount_cents').default(0).notNull(),
    fulfillment: text('fulfillment').$type<OrderFulfillment>().notNull(),
    googleEventId: text('google_event_id'),
    id: uuid('id').defaultRandom().primaryKey(),
    notes: text('notes'),
    orderNumber: text('order_number').notNull().unique(),
    shippingChargedCents: integer('shipping_charged_cents')
      .default(0)
      .notNull(),
    shippingCostCents: integer('shipping_cost_cents').default(0).notNull(),
    sourceText: text('source_text'),
    stampedAt: timestamp('stamped_at', { withTimezone: true }),
    status: text('status').$type<OrderStatus>().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
    zone: text('zone'),
  },
  (table) => [
    index('orders_status_delivery_date_index').on(
      table.status,
      table.deliveryDate
    ),
    index('orders_customer_id_index').on(table.customerId),
    index('orders_contact_phone_index').on(table.contactPhone),
    check(
      'orders_channel_check',
      sql`${table.channel} IN ('whatsapp', 'instagram', 'facebook', 'web', 'in_person')`
    ),
    check(
      'orders_status_check',
      sql`${table.status} IN ('quote', 'confirmed', 'delivered', 'cancelled')`
    ),
    check(
      'orders_fulfillment_check',
      sql`${table.fulfillment} IN ('pickup', 'delivery')`
    ),
    check(
      'orders_discount_cents_check',
      sql`${table.discountCents} >= 0 AND ${table.discountCents} <= 100000000`
    ),
    check(
      'orders_shipping_charged_cents_check',
      sql`${table.shippingChargedCents} >= 0 AND ${table.shippingChargedCents} <= 100000000`
    ),
    check(
      'orders_shipping_cost_cents_check',
      sql`${table.shippingCostCents} >= 0 AND ${table.shippingCostCents} <= 100000000`
    ),
  ]
)

export const orderItems = pgTable(
  'order_items',
  {
    attributes: jsonb('attributes').$type<OrderItemAttributes>(),
    id: uuid('id').defaultRandom().primaryKey(),
    name: text('name').notNull(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    position: integer('position').notNull(),
    productId: text('product_id').references(() => products.id),
    quantity: integer('quantity').notNull(),
    unitCostCents: integer('unit_cost_cents'),
    unitPriceCents: integer('unit_price_cents').notNull(),
  },
  (table) => [
    index('order_items_order_id_index').on(table.orderId, table.position),
    index('order_items_product_id_index').on(table.productId),
    check('order_items_quantity_check', sql`${table.quantity} > 0`),
    check(
      'order_items_unit_cost_cents_check',
      sql`${table.unitCostCents} IS NULL OR (${table.unitCostCents} >= 0 AND ${table.unitCostCents} <= 100000000)`
    ),
    check(
      'order_items_unit_price_cents_check',
      sql`${table.unitPriceCents} >= 0 AND ${table.unitPriceCents} <= 100000000`
    ),
  ]
)

export const orderPayments = pgTable(
  'order_payments',
  {
    amountCents: integer('amount_cents').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    createdByAdminId: uuid('created_by_admin_id').references(() => admins.id),
    id: uuid('id').defaultRandom().primaryKey(),
    kind: text('kind').$type<PaymentKind>().notNull(),
    method: text('method').$type<PaymentMethod>().notNull(),
    orderId: uuid('order_id')
      .notNull()
      .references(() => orders.id, { onDelete: 'cascade' }),
    paidAt: timestamp('paid_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    index('order_payments_order_id_index').on(table.orderId),
    check(
      'order_payments_amount_cents_check',
      sql`${table.amountCents} > 0 AND ${table.amountCents} <= 100000000`
    ),
    check(
      'order_payments_kind_check',
      sql`${table.kind} IN ('deposit', 'balance')`
    ),
    check(
      'order_payments_method_check',
      sql`${table.method} IN ('cash', 'transfer', 'card')`
    ),
  ]
)

export const conversations = pgTable(
  'conversations',
  {
    analysisClaimedUntil: timestamp('analysis_claimed_until', {
      withTimezone: true,
    }),
    analysisErrorCode: text('analysis_error_code').$type<InboxErrorCode>(),
    analysisFailedAt: timestamp('analysis_failed_at', { withTimezone: true }),
    analysisFailures: integer('analysis_failures').default(0).notNull(),
    analysisRequestedAt: timestamp('analysis_requested_at', {
      withTimezone: true,
    }),
    analyzedThroughAt: timestamp('analyzed_through_at', { withTimezone: true }),
    channel: text('channel').$type<ConversationChannel>().notNull(),
    contactName: text('contact_name'),
    contactPhone: text('contact_phone'),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    customerId: uuid('customer_id').references(() => customers.id),
    externalId: text('external_id').notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    lastInboundAt: timestamp('last_inbound_at', { withTimezone: true }),
    lastMessageAt: timestamp('last_message_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    uniqueIndex('conversations_channel_external_id_unique').on(
      table.channel,
      table.externalId
    ),
    index('conversations_last_message_at_index').on(table.lastMessageAt),
    index('conversations_customer_id_index').on(table.customerId),
    check(
      'conversations_channel_check',
      sql`${table.channel} IN ('whatsapp', 'instagram', 'facebook')`
    ),
  ]
)

export const messages = pgTable(
  'messages',
  {
    body: text('body').notNull(),
    channel: text('channel').$type<ConversationChannel>().notNull(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    direction: text('direction').$type<MessageDirection>().notNull(),
    externalId: text('external_id').notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    kind: text('kind').$type<MessageKind>().notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    uniqueIndex('messages_channel_external_id_unique').on(
      table.channel,
      table.externalId
    ),
    index('messages_conversation_sent_at_index').on(
      table.conversationId,
      table.sentAt
    ),
    index('messages_sent_at_index').on(table.sentAt),
    check('messages_direction_check', sql`${table.direction} IN ('in', 'out')`),
    check('messages_kind_check', sql`${table.kind} IN ('text', 'media')`),
    check(
      'messages_channel_check',
      sql`${table.channel} IN ('whatsapp', 'instagram', 'facebook')`
    ),
  ]
)

export const orderDrafts = pgTable(
  'order_drafts',
  {
    confidence: numeric('confidence', {
      mode: 'number',
      precision: 3,
      scale: 2,
    }).notNull(),
    conversationId: uuid('conversation_id')
      .notNull()
      .references(() => conversations.id, { onDelete: 'cascade' }),
    createdAt: timestamp('created_at', { withTimezone: true })
      .defaultNow()
      .notNull(),
    extraction: jsonb('extraction').$type<OrderExtraction>().notNull(),
    id: uuid('id').defaultRandom().primaryKey(),
    messagesFrom: timestamp('messages_from', { withTimezone: true }).notNull(),
    messagesThrough: timestamp('messages_through', {
      withTimezone: true,
    }).notNull(),
    model: text('model').notNull(),
    orderId: uuid('order_id').references(() => orders.id, {
      onDelete: 'set null',
    }),
    resolvedAt: timestamp('resolved_at', { withTimezone: true }),
    resolvedByAdminId: uuid('resolved_by_admin_id').references(() => admins.id),
    status: text('status').$type<DraftStatus>().default('pending').notNull(),
    summary: text('summary').notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true })
      .defaultNow()
      .$onUpdate(() => new Date())
      .notNull(),
  },
  (table) => [
    index('order_drafts_status_created_at_index').on(
      table.status,
      table.createdAt
    ),
    index('order_drafts_conversation_id_index').on(table.conversationId),
    uniqueIndex('order_drafts_one_pending_per_conversation')
      .on(table.conversationId)
      .where(sql`${table.status} = 'pending'`),
    check(
      'order_drafts_status_check',
      sql`${table.status} IN ('pending', 'accepted', 'dismissed')`
    ),
    check(
      'order_drafts_confidence_check',
      sql`${table.confidence} >= 0 AND ${table.confidence} <= 1`
    ),
  ]
)

export const integrationStatus = pgTable('integration_status', {
  key: text('key').$type<IntegrationKey>().primaryKey(),
  lastError: text('last_error'),
  lastSyncAt: timestamp('last_sync_at', { withTimezone: true }),
  lastSyncCount: integer('last_sync_count').default(0).notNull(),
})

/** Latest AI provider quota snapshot (single row, key 'default'). */
export const aiQuotaStatus = pgTable('ai_quota_status', {
  key: text('key').primaryKey(),
  limitRequests: integer('limit_requests'),
  limitTokens: integer('limit_tokens'),
  rateLimitKind: text('rate_limit_kind').$type<'day' | 'minute'>(),
  rateLimitedUntil: timestamp('rate_limited_until', { withTimezone: true }),
  remainingRequests: integer('remaining_requests'),
  remainingTokens: integer('remaining_tokens'),
  requestsResetAt: timestamp('requests_reset_at', { withTimezone: true }),
  tokensResetAt: timestamp('tokens_reset_at', { withTimezone: true }),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .defaultNow()
    .notNull(),
})
