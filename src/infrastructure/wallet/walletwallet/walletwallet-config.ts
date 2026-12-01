import { env } from '@/config/env'

const WALLETWALLET_API_BASE_URL = 'https://api.walletwallet.dev'

export type WalletWalletConfig = {
  apiBaseUrl: string
  apiKey: string
  appUrl: string
  proFeatures: boolean
}

/** Indicates that optional WalletWallet credentials are not configured. */
export class WalletWalletConfigurationError extends Error {
  /** Creates a stable, user-safe configuration error. */
  constructor() {
    super('WalletWallet is not configured. Set WALLETWALLET_API_KEY.')
    this.name = 'WalletWalletConfigurationError'
  }
}

/** Loads and validates WalletWallet configuration only when it is needed. */
export function getWalletWalletConfig(): WalletWalletConfig {
  const apiKey = env.WALLETWALLET_API_KEY
  if (!apiKey) throw new WalletWalletConfigurationError()
  return {
    apiBaseUrl: WALLETWALLET_API_BASE_URL,
    apiKey,
    appUrl: env.APP_URL.replace(/\/$/, ''),
    proFeatures: env.WALLETWALLET_PRO_FEATURES,
  }
}
