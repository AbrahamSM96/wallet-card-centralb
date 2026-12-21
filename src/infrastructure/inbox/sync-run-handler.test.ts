import { describe, expect, it } from 'vitest'

import { handleSyncFinish } from './sync-run-handler'

const SECRET = 's'.repeat(32)

const post = (body: unknown, secret = SECRET): Request =>
  new Request('http://localhost/api/ingest/whatsapp/finish', {
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { Authorization: `Bearer ${secret}` },
    method: 'POST',
  })

describe('handleSyncFinish', () => {
  it('rejects a wrong secret without recording', async () => {
    let records = 0
    const response = await handleSyncFinish(
      post({ accepted: 1, error: null }, 'x'.repeat(32)),
      {
        record: () => {
          records += 1
          return Promise.resolve()
        },
        secret: SECRET,
      }
    )
    expect(response.status).toBe(401)
    expect(records).toBe(0)
  })

  it('records a valid outcome', async () => {
    const outcomes: unknown[] = []
    const response = await handleSyncFinish(
      post({ accepted: 2, error: null }),
      {
        record: (_at, outcome) => {
          outcomes.push(outcome)
          return Promise.resolve()
        },
        secret: SECRET,
      }
    )
    expect(response.status).toBe(200)
    expect(outcomes).toEqual([{ accepted: 2, error: null }])
  })

  it('rejects malformed bodies', async () => {
    const record = (): Promise<void> => Promise.resolve()
    expect(
      (await handleSyncFinish(post('{'), { record, secret: SECRET })).status
    ).toBe(400)
    expect(
      (
        await handleSyncFinish(post({ accepted: -1, error: null }), {
          record,
          secret: SECRET,
        })
      ).status
    ).toBe(400)
  })
})
