import { createWalletWalletApiError } from './walletwallet-api-error'
import type { WalletWalletConfig } from './walletwallet-config'
import type { WalletWalletPassBody } from './walletwallet-pass-builder'

const REQUEST_TIMEOUT_MS = 15_000

export type WalletWalletCreateResult = {
  passData: Uint8Array
  serialNumber: string
}

export type WalletWalletUpdateResult = {
  notifiedDevices?: number
  serialNumber?: string
  unchanged?: boolean
}

/** Reuses the WalletWallet HTTP client and credential per process. */
export class WalletWalletClient {
  static #instance: WalletWalletClient | null = null

  readonly #apiBaseUrl: string
  readonly #apiKey: string
  readonly #fetcher: typeof fetch

  /**
   * Creates a client from validated WalletWallet configuration.
   *
   * @param config - Validated API key and base URL.
   * @param fetcher - HTTP implementation override.
   */
  constructor(config: WalletWalletConfig, fetcher: typeof fetch = fetch) {
    this.#apiBaseUrl = config.apiBaseUrl.replace(/\/$/, '')
    this.#apiKey = config.apiKey
    this.#fetcher = fetcher
  }

  /**
   * Returns the process-wide WalletWallet client.
   *
   * @param config - Validated WalletWallet configuration.
   * @param fetcher - HTTP implementation override.
   */
  static for(
    config: WalletWalletConfig,
    fetcher: typeof fetch = fetch
  ): WalletWalletClient {
    WalletWalletClient.#instance ??= new WalletWalletClient(config, fetcher)
    return WalletWalletClient.#instance
  }

  /**
   * Creates one pass and returns WalletWallet's generated serial and `.pkpass`.
   *
   * @param body - Complete pass presentation body.
   */
  async createPass(
    body: WalletWalletPassBody
  ): Promise<WalletWalletCreateResult> {
    const response = await this.#jsonRequest('/api/passes', {
      body: JSON.stringify(body),
      method: 'POST',
    })
    const parsed = response as {
      applePass?: unknown
      serialNumber?: unknown
    }
    if (
      typeof parsed.serialNumber !== 'string' ||
      typeof parsed.applePass !== 'string'
    ) {
      throw createWalletWalletApiError(
        502,
        'WalletWallet create response is missing serialNumber or applePass'
      )
    }
    return {
      passData: Buffer.from(parsed.applePass, 'base64'),
      serialNumber: parsed.serialNumber,
    }
  }

  /**
   * Replaces an existing pass body.
   *
   * @param serialNumber - WalletWallet generated serial.
   * @param body - Complete pass presentation body.
   */
  async updatePass(
    serialNumber: string,
    body: WalletWalletPassBody
  ): Promise<WalletWalletUpdateResult> {
    const response = await this.#jsonRequest(
      `/api/passes/${encodeURIComponent(serialNumber)}`,
      {
        body: JSON.stringify(body),
        method: 'PUT',
      }
    )
    return response as WalletWalletUpdateResult
  }

  /**
   * Revokes an existing pass.
   *
   * @param serialNumber - WalletWallet generated serial.
   */
  async deletePass(serialNumber: string): Promise<void> {
    await this.#jsonRequest(`/api/passes/${encodeURIComponent(serialNumber)}`, {
      method: 'DELETE',
    })
  }

  /**
   * Downloads the current public `.pkpass` for an existing serial.
   *
   * @param serialNumber - WalletWallet generated serial.
   */
  async downloadPass(serialNumber: string): Promise<Uint8Array> {
    const response = await this.#fetcher(
      `${this.#apiBaseUrl}/p/${encodeURIComponent(serialNumber)}/apple.pkpass`,
      { signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS) }
    )
    if (!response.ok) {
      throw createWalletWalletApiError(response.status, await response.text())
    }
    return new Uint8Array(await response.arrayBuffer())
  }

  /**
   * Performs one authenticated JSON request.
   *
   * @param path - API path relative to the WalletWallet base URL.
   * @param options - Fetch options.
   */
  async #jsonRequest(path: string, options: RequestInit): Promise<unknown> {
    const headers = new Headers(options.headers)
    headers.set('Accept', 'application/json')
    headers.set('Authorization', `Bearer ${this.#apiKey}`)
    headers.set('Content-Type', 'application/json')
    const response = await this.#fetcher(`${this.#apiBaseUrl}${path}`, {
      ...options,
      headers,
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
    if (!response.ok) {
      throw createWalletWalletApiError(response.status, await response.text())
    }
    if (response.status === 204) return {}
    const text = await response.text()
    try {
      return JSON.parse(text)
    } catch {
      throw createWalletWalletApiError(
        502,
        'WalletWallet returned an invalid JSON response'
      )
    }
  }
}
