import type {
  LoyaltyLogger,
  WalletCard,
  WalletIssueResult,
  WalletNotification,
  WalletProvider,
} from '@/domain/loyalty/wallet-provider'
import { ServerLogger } from '@/infrastructure/server-logger'

import {
  WalletWalletApiError,
  WalletWalletQuotaError,
} from './walletwallet-api-error'
import { WalletWalletClient } from './walletwallet-client'
import {
  getWalletWalletConfig,
  type WalletWalletConfig,
} from './walletwallet-config'
import {
  type WalletWalletPassBody,
  WalletWalletPassBuilder,
} from './walletwallet-pass-builder'
import {
  type WalletWalletQuotaStore,
  walletWalletQuotaStore,
} from './walletwallet-quota-store'
import {
  type WalletWalletSerialStore,
  walletWalletSerialStore,
} from './walletwallet-serial-store'

type WalletWalletTransport = Pick<
  WalletWalletClient,
  'createPass' | 'deletePass' | 'downloadPass' | 'updatePass'
>

type WalletWalletAdapterDependencies = {
  client?: WalletWalletTransport
  config?: WalletWalletConfig
  logger?: LoyaltyLogger
  quotaStore?: WalletWalletQuotaStore
  serialStore?: WalletWalletSerialStore
}

/** Implements Apple Wallet passes through WalletWallet's hosted service. */
export class WalletWalletAdapter implements WalletProvider {
  #client: WalletWalletTransport | null
  #config: WalletWalletConfig | null
  readonly #logger: LoyaltyLogger
  readonly #quotaStore: WalletWalletQuotaStore
  readonly #serialStore: WalletWalletSerialStore

  /**
   * Creates a lazy-configured WalletWallet adapter.
   *
   * @param dependencies - Optional configuration, client, stores, and logger.
   * @param dependencies.client - HTTP client override.
   * @param dependencies.config - Validated configuration override.
   * @param dependencies.logger - Recoverable failure logger.
   * @param dependencies.quotaStore - Quota notice store override.
   * @param dependencies.serialStore - Serial store override.
   */
  constructor(dependencies: WalletWalletAdapterDependencies = {}) {
    this.#client = dependencies.client ?? null
    this.#config = dependencies.config ?? null
    this.#logger = dependencies.logger ?? new ServerLogger()
    this.#quotaStore = dependencies.quotaStore ?? walletWalletQuotaStore
    this.#serialStore = dependencies.serialStore ?? walletWalletSerialStore
  }

  /**
   * Creates or refreshes the WalletWallet pass and returns its `.pkpass`.
   *
   * @param card - Trusted card presentation data.
   */
  async issue(card: WalletCard): Promise<WalletIssueResult> {
    try {
      const serialNumber = await this.#serialStore.find(card.cardId)
      if (!serialNumber) return await this.#create(card)

      try {
        await this.#withPlanFallback(card, (body) =>
          this.#transport().updatePass(serialNumber, body)
        )
      } catch (error) {
        if (isNotFound(error)) {
          await this.#serialStore.clear(card.cardId, serialNumber)
          return await this.#create(card)
        }
        throw error
      }
      const passData = await this.#transport().downloadPass(serialNumber)
      await this.#markSuccess()
      return { passData }
    } catch (error) {
      await this.#handleFailure(error)
      throw error
    }
  }

  /**
   * Keeps the change message as the only update notification.
   *
   * @param _card - Trusted card presentation data.
   * @param _notification - Message represented through pass changeMessage.
   */
  notify(_card: WalletCard, _notification: WalletNotification): Promise<void> {
    this.#configuration()
    return Promise.resolve()
  }

  /**
   * Replaces an existing pass or revokes it when the card is voided.
   *
   * @param card - Trusted card presentation data.
   */
  async update(card: WalletCard): Promise<void> {
    const serialNumber = await this.#serialStore.find(card.cardId)
    if (!serialNumber) return

    try {
      if (card.status === 'voided') {
        try {
          await this.#transport().deletePass(serialNumber)
        } catch (error) {
          if (!isNotFound(error)) throw error
          await this.#serialStore.clear(card.cardId, serialNumber)
        }
      } else {
        try {
          await this.#withPlanFallback(card, (body) =>
            this.#transport().updatePass(serialNumber, body)
          )
        } catch (error) {
          if (!isNotFound(error)) throw error
          await this.#serialStore.clear(card.cardId, serialNumber)
          return
        }
      }
      await this.#markSuccess()
    } catch (error) {
      await this.#handleFailure(error)
      throw error
    }
  }

  /**
   * Builds a WalletWallet body from trusted data.
   *
   * @param card - Trusted card presentation data.
   * @param proFeatures - Whether to include trial/Pro presentation fields.
   */
  #builder(card: WalletCard, proFeatures: boolean): WalletWalletPassBuilder {
    return new WalletWalletPassBuilder({
      appUrl: this.#configuration().appUrl,
      card,
      proFeatures,
    })
  }

  /** Returns the lazy process-wide WalletWallet client. */
  #transport(): WalletWalletTransport {
    this.#client ??= WalletWalletClient.for(this.#configuration())
    return this.#client
  }

  /** Loads optional environment configuration on first operation. */
  #configuration(): WalletWalletConfig {
    this.#config ??= getWalletWalletConfig()
    return this.#config
  }

  /**
   * Creates a pass, atomically reserves its serial, and returns the winner.
   *
   * @param card - Trusted card presentation data.
   */
  async #create(card: WalletCard): Promise<WalletIssueResult> {
    const created = await this.#withPlanFallback(card, (body) =>
      this.#transport().createPass(body)
    )
    const winner = await this.#serialStore.reserve(
      card.cardId,
      created.serialNumber
    )
    if (!winner) throw new Error('WalletWallet serial reservation failed')
    if (winner === created.serialNumber) {
      await this.#markSuccess()
      return { passData: created.passData }
    }

    await this.#deleteLoser(created.serialNumber)
    const passData = await this.#transport().downloadPass(winner)
    await this.#markSuccess()
    return { passData }
  }

  /**
   * Retries one rejected Pro write with the phase-11 Free presentation.
   *
   * @param card - Trusted card presentation data.
   * @param operation - POST or PUT operation receiving the complete body.
   */
  async #withPlanFallback<Result>(
    card: WalletCard,
    operation: (body: WalletWalletPassBody) => Promise<Result>
  ): Promise<Result> {
    const proFeatures = this.#configuration().proFeatures
    try {
      return await operation(this.#builder(card, proFeatures).build())
    } catch (error) {
      if (!proFeatures || !isPlanRejection(error)) throw error
      this.#logger.error(
        'WalletWallet Pro presentation rejected; retrying basic mode',
        error
      )
      try {
        await this.#quotaStore.recordBasicMode()
      } catch (storeError) {
        this.#logger.error(
          'WalletWallet basic mode status write failed',
          storeError
        )
      }
      return operation(this.#builder(card, false).build())
    }
  }

  /**
   * Deletes a pass that lost the serial race without masking the winner.
   *
   * @param serialNumber - Losing WalletWallet serial.
   */
  async #deleteLoser(serialNumber: string): Promise<void> {
    try {
      await this.#transport().deletePass(serialNumber)
    } catch (error) {
      this.#logger.error('WalletWallet duplicate pass cleanup failed', error)
    }
  }

  /**
   * Records quota exhaustion without masking the original provider error.
   *
   * @param error - Failure raised by WalletWallet.
   */
  async #handleFailure(error: unknown): Promise<void> {
    if (!(error instanceof WalletWalletQuotaError)) return
    try {
      await this.#quotaStore.record(error.resetDate)
    } catch (storeError) {
      this.#logger.error('WalletWallet quota status write failed', storeError)
    }
    this.#logger.error('WalletWallet monthly quota exhausted', error)
  }

  /** Clears a stale quota notice after a successful provider operation. */
  async #markSuccess(): Promise<void> {
    try {
      await this.#quotaStore.clear()
    } catch (error) {
      this.#logger.error('WalletWallet quota status clear failed', error)
    }
  }
}

/**
 * Detects a WalletWallet serial that no longer exists.
 *
 * @param error - Failure raised by the client.
 */
function isNotFound(error: unknown): boolean {
  return error instanceof WalletWalletApiError && error.status === 404
}

/**
 * Detects a trial/plan rejection eligible for one Free-body retry.
 *
 * @param error - Failure raised by the WalletWallet client.
 */
function isPlanRejection(error: unknown): boolean {
  return (
    error instanceof WalletWalletApiError &&
    (error.status === 402 ||
      error.status === 403 ||
      /\b(plan|trial|pro feature|upgrade)\b/i.test(error.message))
  )
}
