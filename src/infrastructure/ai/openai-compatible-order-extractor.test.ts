import type {
  AiQuotaRecorder,
  AiQuotaSnapshot,
  AiRateLimit,
} from '@/domain/inbox/ai-quota'
import { describe, expect, it } from 'vitest'

import { OpenAiCompatibleOrderExtractor } from './openai-compatible-order-extractor'

const input = {
  catalog: [{ id: 'caja', name: 'Caja' }],
  messages: [
    {
      body: 'hola',
      direction: 'in' as const,
      kind: 'text' as const,
      sentAt: new Date('2026-12-15T18:00:00Z'),
    },
  ],
  now: new Date('2026-12-15T19:00:00Z'),
  pendingDraft: null,
}

const NOT_ORDER = '{"isOrder":false,"confidence":0.9,"summary":"s","items":[]}'

const reply = (
  content: string
): { json: () => Promise<unknown>; ok: true; status: 200 } => ({
  json: () => Promise.resolve({ choices: [{ message: { content } }] }),
  ok: true,
  status: 200,
})

describe('OpenAiCompatibleOrderExtractor', () => {
  it('posts a deterministic JSON-mode request and parses the answer', async () => {
    const requests: Array<{ init: RequestInit; url: string }> = []
    const fetcher = (
      url: string,
      init: RequestInit
    ): ReturnType<
      NonNullable<
        ConstructorParameters<typeof OpenAiCompatibleOrderExtractor>[0]['fetch']
      >
    > => {
      requests.push({ init, url })
      return Promise.resolve(
        reply(
          '<think>x</think>{"isOrder":true,"confidence":0.8,"summary":"s","items":[{"name":"Caja","productId":"caja","quantity":1}]}'
        )
      )
    }
    const extractor = new OpenAiCompatibleOrderExtractor({
      apiKey: 'k',
      baseUrl: 'https://ai.example.com/v1/',
      fetch: fetcher,
      model: 'm',
    })
    const result = await extractor.extract(input)
    expect(result.items[0]?.productId).toBe('caja')

    const request = requests[0]
    if (!request) throw new Error('No request was sent')
    expect(request.url).toBe('https://ai.example.com/v1/chat/completions')
    const body = JSON.parse(request.init.body as string) as Record<
      string,
      unknown
    >
    expect(body).toMatchObject({
      max_tokens: 1200,
      model: 'm',
      response_format: { type: 'json_object' },
      temperature: 0,
    })
    expect((request.init.headers as Record<string, string>).Authorization).toBe(
      'Bearer k'
    )
  })

  it('maps HTTP, network and shape failures to inbox errors', async () => {
    const make = (
      fetcher: ConstructorParameters<
        typeof OpenAiCompatibleOrderExtractor
      >[0]['fetch']
    ): OpenAiCompatibleOrderExtractor =>
      new OpenAiCompatibleOrderExtractor({
        apiKey: 'k',
        baseUrl: 'https://x.test',
        fetch: fetcher,
        model: 'm',
      })
    await expect(
      make(() =>
        Promise.resolve({
          json: () => Promise.resolve({}),
          ok: false,
          status: 500,
        })
      ).extract(input)
    ).rejects.toMatchObject({ code: 'EXTRACTION_FAILED' })
    await expect(
      make(() => Promise.reject(new Error('offline'))).extract(input)
    ).rejects.toMatchObject({ code: 'EXTRACTION_FAILED' })
    await expect(
      make(() =>
        Promise.resolve({
          json: () =>
            Promise.resolve({
              error: {
                message:
                  'Request too large for model `m` on tokens per minute (TPM): Limit 6000, Requested 7712, please reduce your message size and try again.',
              },
            }),
          ok: false,
          status: 413,
        })
      ).extract(input)
    ).rejects.toMatchObject({
      code: 'AI_REQUEST_TOO_LARGE',
      message: 'AI request too large: requested 7712 of 6000 tokens',
    })
    await expect(
      make(() =>
        Promise.resolve({
          json: () => Promise.reject(new Error('not json')),
          ok: false,
          status: 413,
        })
      ).extract(input)
    ).rejects.toMatchObject({
      code: 'AI_REQUEST_TOO_LARGE',
      message: 'AI request too large: token limit exceeded',
    })
    await expect(
      make(() =>
        Promise.resolve({
          json: () => Promise.resolve({ choices: [] }),
          ok: true,
          status: 200,
        })
      ).extract(input)
    ).rejects.toMatchObject({ code: 'EXTRACTION_INVALID' })
    await expect(
      make(() => Promise.resolve(reply('not json'))).extract(input)
    ).rejects.toMatchObject({ code: 'EXTRACTION_INVALID' })
  })

  it('maps HTTP 429 to a rate-limit error with the retry-after seconds', async () => {
    const make = (retryAfter: string | null): OpenAiCompatibleOrderExtractor =>
      new OpenAiCompatibleOrderExtractor({
        apiKey: 'k',
        baseUrl: 'https://x.test',
        fetch: () =>
          Promise.resolve({
            headers: { get: () => retryAfter },
            json: () => Promise.resolve({}),
            ok: false,
            status: 429,
          }),
        model: 'm',
      })
    await expect(make('42').extract(input)).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
      retryAfterSeconds: 42,
    })
    await expect(make(null).extract(input)).rejects.toMatchObject({
      code: 'AI_RATE_LIMITED',
      retryAfterSeconds: null,
    })
  })

  describe('quota recording', () => {
    const quotaHeaders: Record<string, string> = {
      'retry-after': '30',
      'x-ratelimit-limit-requests': '100',
      'x-ratelimit-remaining-requests': '88',
      'x-ratelimit-reset-requests': '2h52m48s',
    }
    const NOW = new Date('2026-12-15T19:00:00Z')
    const build = (
      status: 200 | 429,
      record: AiQuotaRecorder['record']
    ): OpenAiCompatibleOrderExtractor =>
      new OpenAiCompatibleOrderExtractor({
        apiKey: 'k',
        baseUrl: 'https://x.test',
        fetch: () =>
          Promise.resolve({
            headers: { get: (name: string) => quotaHeaders[name] ?? null },
            json: () =>
              Promise.resolve({
                choices: [{ message: { content: NOT_ORDER } }],
              }),
            ok: status === 200,
            status,
          }),
        logger: { error: () => undefined },
        model: 'm',
        now: () => NOW,
        quotaRecorder: { record },
      })

    it('records the snapshot after an ok response', async () => {
      const calls: Array<[AiQuotaSnapshot, AiRateLimit | null]> = []
      await build(200, (snapshot, limit) => {
        calls.push([snapshot, limit])
        return Promise.resolve()
      }).extract(input)
      expect(calls).toHaveLength(1)
      expect(calls[0]?.[0].remainingRequests).toBe(88)
      expect(calls[0]?.[1]).toBeNull()
    })

    it('records a minute window on 429', async () => {
      const calls: Array<AiRateLimit | null> = []
      await expect(
        build(429, (_snapshot, limit) => {
          calls.push(limit)
          return Promise.resolve()
        }).extract(input)
      ).rejects.toMatchObject({ code: 'AI_RATE_LIMITED' })
      expect(calls[0]).toEqual({
        kind: 'minute',
        until: new Date(NOW.getTime() + 30_000),
      })
    })

    it('never breaks the analysis when recording fails', async () => {
      await expect(
        build(200, () => Promise.reject(new Error('db down'))).extract(input)
      ).resolves.toMatchObject({ isOrder: false })
    })
  })
})
