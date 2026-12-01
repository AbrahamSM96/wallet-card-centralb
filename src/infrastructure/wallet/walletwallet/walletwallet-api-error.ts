const MAX_WALLETWALLET_ERROR_LENGTH = 300

/** Represents a diagnostic WalletWallet REST failure. */
export class WalletWalletApiError extends Error {
  readonly status: number

  /**
   * Creates an API error with status and a safely truncated detail.
   *
   * @param status - HTTP response status.
   * @param detail - WalletWallet response detail.
   */
  constructor(status: number, detail: string) {
    super(
      `WalletWallet API ${status}: ${detail.slice(
        0,
        MAX_WALLETWALLET_ERROR_LENGTH
      )}`
    )
    this.name = 'WalletWalletApiError'
    this.status = status
  }
}

/** Represents WalletWallet's monthly quota exhaustion response. */
export class WalletWalletQuotaError extends WalletWalletApiError {
  readonly resetDate: string | null

  /**
   * Creates a quota error with the provider's reset date when available.
   *
   * @param status - HTTP response status.
   * @param detail - WalletWallet response detail.
   * @param resetDate - Quota reset date from the response.
   */
  constructor(status: number, detail: string, resetDate: string | null) {
    super(status, detail)
    this.name = 'WalletWalletQuotaError'
    this.resetDate = resetDate
  }
}

/**
 * Extracts WalletWallet's error/message fields and quota reset date.
 *
 * @param status - HTTP response status.
 * @param responseText - Raw WalletWallet response body.
 */
export function createWalletWalletApiError(
  status: number,
  responseText: string
): WalletWalletApiError {
  let detail = responseText.trim() || 'Unknown WalletWallet error'
  let resetDate: string | null = null
  try {
    const parsed = JSON.parse(responseText) as {
      error?: unknown
      message?: unknown
      resetDate?: unknown
    }
    const parts = [parsed.error, parsed.message]
      .filter((value): value is string => typeof value === 'string')
      .filter((value) => value.length > 0)
    if (parts.length > 0) detail = parts.join(': ')
    if (typeof parsed.resetDate === 'string') resetDate = parsed.resetDate
  } catch {
    // Keep the raw response text for diagnostics.
  }
  if (status === 429) {
    return new WalletWalletQuotaError(status, detail, resetDate)
  }
  return new WalletWalletApiError(status, detail)
}
