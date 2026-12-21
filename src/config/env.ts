import { z } from 'zod'

const environmentSchema = z.object({
  AI_API_KEY: z.string().min(1).optional(),
  AI_BASE_URL: z.url().optional(),
  AI_MODEL: z.string().min(1).optional(),
  APPLE_APNS_KEY_BASE64: z.string().min(1).optional(),
  APPLE_APNS_KEY_ID: z.string().min(1).optional(),
  APPLE_PASS_CERT_BASE64: z.string().min(1).optional(),
  APPLE_PASS_KEY_BASE64: z.string().min(1).optional(),
  APPLE_PASS_KEY_PASSPHRASE: z.string().optional(),
  APPLE_PASS_TYPE_ID: z.string().min(1).optional(),
  APPLE_TEAM_ID: z.string().min(1).optional(),
  APPLE_WALLET_PROVIDER: z.enum(['walletwallet', 'native']).optional(),
  APPLE_WWDR_CERT_BASE64: z.string().min(1).optional(),
  APP_URL: z.url(),
  CRON_SECRET: z.string().min(32).optional(),
  DATABASE_URL: z.url().startsWith('postgres'),
  GOOGLE_WALLET_CLASS_SUFFIX: z.string().min(1).optional(),
  GOOGLE_WALLET_ISSUER_ID: z.string().min(1).optional(),
  GOOGLE_WALLET_LOGO_URL: z.url().optional(),
  GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64: z.string().min(1).optional(),
  INGEST_SECRET: z.string().min(32).optional(),
  NODE_ENV: z
    .enum(['development', 'production', 'test'])
    .default('development'),
  PUBLIC_API_ALLOWED_ORIGINS: z
    .string()
    .default('')
    .transform((value) =>
      value
        .split(',')
        .map((origin) => origin.trim())
        .filter(Boolean)
    ),
  SESSION_SECRET: z.string().min(32),
  WALLETWALLET_API_KEY: z.string().min(1).optional(),
  WALLETWALLET_PRO_FEATURES: z
    .enum(['true', 'false'])
    .default('true')
    .transform((value) => value === 'true'),
  WA_MAC_SECRET: z.string().min(32).optional(),
  WA_MAC_URL: z.url().optional(),
})

export const env = environmentSchema.parse({
  AI_API_KEY: process.env.AI_API_KEY || undefined,
  AI_BASE_URL: process.env.AI_BASE_URL || undefined,
  AI_MODEL: process.env.AI_MODEL || undefined,
  APPLE_APNS_KEY_BASE64: process.env.APPLE_APNS_KEY_BASE64 || undefined,
  APPLE_APNS_KEY_ID: process.env.APPLE_APNS_KEY_ID || undefined,
  APPLE_PASS_CERT_BASE64: process.env.APPLE_PASS_CERT_BASE64 || undefined,
  APPLE_PASS_KEY_BASE64: process.env.APPLE_PASS_KEY_BASE64 || undefined,
  APPLE_PASS_KEY_PASSPHRASE: process.env.APPLE_PASS_KEY_PASSPHRASE || undefined,
  APPLE_PASS_TYPE_ID: process.env.APPLE_PASS_TYPE_ID || undefined,
  APPLE_TEAM_ID: process.env.APPLE_TEAM_ID || undefined,
  APPLE_WALLET_PROVIDER: process.env.APPLE_WALLET_PROVIDER || undefined,
  APPLE_WWDR_CERT_BASE64: process.env.APPLE_WWDR_CERT_BASE64 || undefined,
  APP_URL: process.env.APP_URL,
  CRON_SECRET: process.env.CRON_SECRET || undefined,
  DATABASE_URL: process.env.DATABASE_URL,
  GOOGLE_WALLET_CLASS_SUFFIX:
    process.env.GOOGLE_WALLET_CLASS_SUFFIX || undefined,
  GOOGLE_WALLET_ISSUER_ID: process.env.GOOGLE_WALLET_ISSUER_ID || undefined,
  GOOGLE_WALLET_LOGO_URL: process.env.GOOGLE_WALLET_LOGO_URL || undefined,
  GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64:
    process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64 || undefined,
  INGEST_SECRET: process.env.INGEST_SECRET || undefined,
  NODE_ENV: process.env.NODE_ENV,
  PUBLIC_API_ALLOWED_ORIGINS: process.env.PUBLIC_API_ALLOWED_ORIGINS,
  SESSION_SECRET: process.env.SESSION_SECRET,
  WALLETWALLET_API_KEY: process.env.WALLETWALLET_API_KEY || undefined,
  WALLETWALLET_PRO_FEATURES: process.env.WALLETWALLET_PRO_FEATURES || undefined,
  WA_MAC_SECRET: process.env.WA_MAC_SECRET || undefined,
  WA_MAC_URL: process.env.WA_MAC_URL || undefined,
})
