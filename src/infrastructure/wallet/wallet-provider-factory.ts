import { env } from '@/config/env'
import type { CardPlatform } from '@/domain/loyalty/types'
import type { WalletProvider } from '@/domain/loyalty/wallet-provider'
import { AppleWalletAdapter } from '@/infrastructure/wallet/apple/apple-wallet-adapter'
import { GoogleWalletAdapter } from '@/infrastructure/wallet/google/google-wallet-adapter'
import { WalletWalletConfigurationError } from '@/infrastructure/wallet/walletwallet/walletwallet-config'
import { WalletWalletAdapter } from '@/infrastructure/wallet/walletwallet/walletwallet-wallet-adapter'

export type AppleWalletProvider = 'walletwallet' | 'native'

/** Selects a concrete wallet adapter without exposing it to the domain. */
export class WalletProviderFactory {
  /**
   * Returns the adapter for a wallet platform.
   *
   * @param platform - Requested wallet platform.
   */
  static for(platform: CardPlatform): WalletProvider {
    if (platform === 'google') return new GoogleWalletAdapter()
    const provider = this.appleProvider()
    if (provider === 'walletwallet' && !env.WALLETWALLET_API_KEY) {
      throw new WalletWalletConfigurationError()
    }
    return provider === 'walletwallet'
      ? new WalletWalletAdapter()
      : new AppleWalletAdapter()
  }

  /**
   * Resolves the Apple provider from explicit configuration or available keys.
   */
  static appleProvider(): AppleWalletProvider {
    if (env.APPLE_WALLET_PROVIDER) return env.APPLE_WALLET_PROVIDER
    return env.WALLETWALLET_API_KEY ? 'walletwallet' : 'native'
  }
}
