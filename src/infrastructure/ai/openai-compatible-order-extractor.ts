import {
  type AiQuotaRecorder,
  deriveRateLimit,
  parseGroqRateLimitHeaders,
} from '@/domain/inbox/ai-quota'
import { InboxError } from '@/domain/inbox/errors'
import { parseExtraction } from '@/domain/inbox/extraction'
import {
  buildExtractionUserMessage,
  EXTRACTION_SYSTEM_PROMPT,
  type ExtractionInput,
} from '@/domain/inbox/prompt'
import type { OrderExtractor } from '@/domain/inbox/repositories'
import type { OrderExtraction } from '@/domain/inbox/types'
import type { LoyaltyLogger } from '@/domain/loyalty/wallet-provider'
import { z } from 'zod'

const TIMEOUT_MS = 30_000
/**
 * Output cap: the JSON answer is short, and it counts toward TPM and OTPM
 * limits (Groq rejects any request whose max_tokens exceeds the 1000 OTPM).
 */
const MAX_OUTPUT_TOKENS = 900

const completionSchema = z.object({
  choices: z
    .array(z.object({ message: z.object({ content: z.string().nullable() }) }))
    .min(1),
})

type FetchLike = (
  input: string,
  init: RequestInit
) => Promise<
  Pick<Response, 'json' | 'ok' | 'status'> & {
    headers?: Pick<Headers, 'get'>
  }
>

type ExtractorConfig = {
  apiKey: string
  baseUrl: string
  fetch?: FetchLike
  /** Logs quota recording failures; they never break analysis. */
  logger?: LoyaltyLogger
  model: string
  /** Clock, replaceable in tests. */
  now?: () => Date
  /** Persists the provider quota after every response. */
  quotaRecorder?: AiQuotaRecorder
}

const tooLargeSchema = z.object({ error: z.object({ message: z.string() }) })

/**
 * Reads "Limit N, Requested M" from a 413 body (Groq's wording) for the logs.
 *
 * @param response - Provider response with status 413.
 */
async function describeTooLarge(
  response: Pick<Response, 'json'>
): Promise<string> {
  try {
    const body = tooLargeSchema.safeParse(await response.json())
    const match = body.success
      ? /Limit (\d+), Requested (\d+)/.exec(body.data.error.message)
      : null
    return match
      ? `requested ${match[2]} of ${match[1]} tokens`
      : 'token limit exceeded'
  } catch {
    return 'token limit exceeded'
  }
}

/** Calls any OpenAI-compatible `/chat/completions` endpoint (Groq, etc.). */
export class OpenAiCompatibleOrderExtractor implements OrderExtractor {
  readonly model: string
  readonly #apiKey: string
  readonly #baseUrl: string
  readonly #fetch: FetchLike
  readonly #logger: LoyaltyLogger | null
  readonly #now: () => Date
  readonly #quotaRecorder: AiQuotaRecorder | null

  /**
   * Creates the adapter.
   *
   * @param config - Endpoint settings.
   * @param config.apiKey - Bearer token for the provider.
   * @param config.baseUrl - Base URL without the `/chat/completions` suffix.
   * @param config.fetch - Replaceable HTTP client, for tests.
   * @param config.logger - Sink for quota recording failures.
   * @param config.model - Model identifier sent to the provider.
   * @param config.now - Clock used to date the quota snapshot.
   * @param config.quotaRecorder - Port that stores the rate-limit headers.
   */
  constructor({
    apiKey,
    baseUrl,
    fetch: fetcher,
    logger,
    model,
    now,
    quotaRecorder,
  }: ExtractorConfig) {
    this.#apiKey = apiKey
    this.#baseUrl = baseUrl.replace(/\/+$/, '')
    this.#fetch =
      fetcher ?? ((input, init): ReturnType<FetchLike> => fetch(input, init))
    this.model = model
    this.#logger = logger ?? null
    this.#now = now ?? ((): Date => new Date())
    this.#quotaRecorder = quotaRecorder ?? null
  }

  /**
   * Stores the quota headers of a response; failures are logged, never thrown.
   *
   * @param response - Provider response.
   * @param retryAfterSeconds - Parsed `retry-after` for 429 responses.
   */
  async #recordQuota(
    response: Awaited<ReturnType<FetchLike>>,
    retryAfterSeconds: number | null
  ): Promise<void> {
    if (!this.#quotaRecorder || !response.headers) return
    try {
      const now = this.#now()
      const snapshot = parseGroqRateLimitHeaders(response.headers, now)
      const rateLimit =
        response.status === 429
          ? deriveRateLimit(snapshot, retryAfterSeconds, now)
          : null
      await this.#quotaRecorder.record(snapshot, rateLimit)
    } catch (error) {
      this.#logger?.error('Could not record the AI quota', error)
    }
  }

  /**
   * Asks the model for a structured extraction of the conversation.
   *
   * @param input - Conversation window and context.
   */
  async extract(input: ExtractionInput): Promise<OrderExtraction> {
    let response: Awaited<ReturnType<FetchLike>>
    try {
      response = await this.#fetch(`${this.#baseUrl}/chat/completions`, {
        body: JSON.stringify({
          max_tokens: MAX_OUTPUT_TOKENS,
          messages: [
            { content: EXTRACTION_SYSTEM_PROMPT, role: 'system' },
            { content: buildExtractionUserMessage(input), role: 'user' },
          ],
          model: this.model,
          response_format: { type: 'json_object' },
          temperature: 0,
        }),
        headers: {
          Authorization: `Bearer ${this.#apiKey}`,
          'Content-Type': 'application/json',
        },
        method: 'POST',
        signal: AbortSignal.timeout(TIMEOUT_MS),
      })
    } catch {
      throw new InboxError(
        'EXTRACTION_FAILED',
        'AI request failed or timed out'
      )
    }
    const header = response.headers?.get('retry-after')
    const parsed = header ? Number(header) : Number.NaN
    const retryAfter = Number.isFinite(parsed) && parsed >= 0 ? parsed : null
    await this.#recordQuota(
      response,
      response.status === 429 ? retryAfter : null
    )
    if (response.status === 429) {
      throw new InboxError(
        'AI_RATE_LIMITED',
        'AI request was rate limited',
        retryAfter
      )
    }
    if (response.status === 413) {
      throw new InboxError(
        'AI_REQUEST_TOO_LARGE',
        `AI request too large: ${await describeTooLarge(response)}`
      )
    }
    if (!response.ok) {
      throw new InboxError(
        'EXTRACTION_FAILED',
        `AI request returned status ${response.status}`
      )
    }

    const body = completionSchema.safeParse(await response.json())
    const content = body.success ? body.data.choices[0]?.message.content : null
    if (!content) {
      throw new InboxError('EXTRACTION_INVALID', 'AI response had no content')
    }
    return parseExtraction(content, input.catalog)
  }
}
