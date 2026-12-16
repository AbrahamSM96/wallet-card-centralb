import { describe, expect, it } from 'vitest'

import { handleIngestRequest } from './ingest-handler'

const SECRET = 's'.repeat(32)

const validBody = {
  conversations: [{ externalId: 'c1@lid' }],
  messages: [
    {
      body: 'hola',
      conversationExternalId: 'c1@lid',
      direction: 'in',
      externalId: 'm1',
      kind: 'text',
      sentAt: '2026-12-01T10:00:00.000Z',
    },
  ],
}

type Deps = {
  analyze: () => Promise<unknown>
  calls: { analyze: number; ingest: number; schedule: number }
  ingest: () => Promise<{
    accepted: number
    duplicates: number
    latestSentAt: string
  }>
  schedule: (task: () => Promise<void>) => Promise<void>
  secret: string
}

function deps(): Deps {
  const calls = { analyze: 0, ingest: 0, schedule: 0 }
  return {
    analyze: () => {
      calls.analyze += 1
      return Promise.resolve({})
    },
    calls,
    ingest: () => {
      calls.ingest += 1
      return Promise.resolve({
        accepted: 1,
        duplicates: 0,
        latestSentAt: '2026-12-01T10:00:00.000Z',
      })
    },
    schedule: (task) => {
      calls.schedule += 1
      return task()
    },
    secret: SECRET,
  }
}

const post = (
  body: string,
  token: string | null = SECRET,
  headers: Record<string, string> = {}
): Request =>
  new Request('http://localhost/api/ingest/whatsapp', {
    body,
    headers: {
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...headers,
    },
    method: 'POST',
  })

describe('handleIngestRequest', () => {
  it('rejects missing or wrong credentials before reading the body', async () => {
    const d = deps()
    expect((await handleIngestRequest(post('{}', null), d)).status).toBe(401)
    expect(
      (await handleIngestRequest(post('{}', 'x'.repeat(32)), d)).status
    ).toBe(401)
    expect(d.calls.ingest).toBe(0)
  })

  it('rejects invalid JSON and invalid shapes without echoing content', async () => {
    const d = deps()
    expect((await handleIngestRequest(post('{nope'), d)).status).toBe(400)
    const response = await handleIngestRequest(
      post(
        JSON.stringify({
          conversations: [],
          messages: [{ ...validBody.messages[0] }],
        })
      ),
      d
    )
    expect(response.status).toBe(400)
    expect(JSON.stringify(await response.json())).not.toContain('hola')
    expect(d.calls.ingest).toBe(0)
  })

  it('rejects batches over 500 messages and bodies over 2 MB', async () => {
    const d = deps()
    const many = {
      conversations: validBody.conversations,
      messages: Array.from({ length: 501 }, (_, i) => ({
        ...validBody.messages[0],
        externalId: `m${i}`,
      })),
    }
    expect(
      (await handleIngestRequest(post(JSON.stringify(many)), d)).status
    ).toBe(400)
    const huge = 'x'.repeat(2 * 1024 * 1024 + 1)
    expect((await handleIngestRequest(post(huge), d)).status).toBe(413)
    expect(
      (
        await handleIngestRequest(
          post('{}', SECRET, { 'content-length': String(3 * 1024 * 1024) }),
          d
        )
      ).status
    ).toBe(413)
  })

  it('stores a valid batch and schedules analysis after responding', async () => {
    const d = deps()
    const response = await handleIngestRequest(
      post(JSON.stringify(validBody)),
      d
    )
    expect(response.status).toBe(200)
    expect(await response.json()).toEqual({
      accepted: 1,
      duplicates: 0,
      latestSentAt: '2026-12-01T10:00:00.000Z',
    })
    expect(d.calls.schedule).toBe(1)
    expect(d.calls.analyze).toBe(1)
  })

  it('skips scheduling analysis when the batch says analyze: false', async () => {
    const d = deps()
    const response = await handleIngestRequest(
      post(JSON.stringify({ ...validBody, analyze: false })),
      d
    )
    expect(response.status).toBe(200)
    expect(d.calls.ingest).toBe(1)
    expect(d.calls.schedule).toBe(0)
  })
})
