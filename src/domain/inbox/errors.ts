export type InboxErrorCode =
  | 'AI_RATE_LIMITED'
  | 'AI_REQUEST_TOO_LARGE'
  | 'AI_NOT_CONFIGURED'
  | 'ANALYSIS_IN_PROGRESS'
  | 'CONVERSATION_NOT_FOUND'
  | 'DRAFT_NOT_FOUND'
  | 'DRAFT_NOT_PENDING'
  | 'EXTRACTION_FAILED'
  | 'EXTRACTION_INVALID'

/** Identifies an expected inbox failure with a stable code. */
export class InboxError extends Error {
  /**
   * Creates a domain error suitable for translation at an application edge.
   *
   * @param code - Stable machine-readable failure code.
   * @param message - Internal human-readable explanation.
   * @param retryAfterSeconds - Provider wait hint for rate limits, if sent.
   */
  constructor(
    readonly code: InboxErrorCode,
    message: string,
    readonly retryAfterSeconds: number | null = null
  ) {
    super(message)
    this.name = 'InboxError'
  }
}
