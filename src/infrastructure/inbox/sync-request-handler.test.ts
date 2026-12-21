import { describe, expect, it } from 'vitest'

import { handleSyncClaim, handleSyncFinish } from './sync-request-handler'

const SECRET = 's'.repeat(32)

const post = (body: unknown, secret = SECRET): Request =>
  new Request('http://localhost/api/ingest/whatsapp/finish', {
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { Authorization: `Bearer ${secret}` },
    method: 'POST',
  })

describe('handleSyncClaim', () => {
  it('rejects a wrong secret without claiming', async () => {
    let claims = 0
    const response = await handleSyncClaim(post({}, 'x'.repeat(32)), {
      claim: () => {
        claims += 1
        return Promise.resolve(true)
      },
      secret: SECRET,
    })
    expect(response.status).toBe(401)
    expect(claims).toBe(0)
  })

  it('reports whether a request was claimed', async () => {
    const response = await handleSyncClaim(post({}), {
      claim: () => Promise.resolve(false),
      secret: SECRET,
    })
    expect(await response.json()).toEqual({ claimed: false })
  })
})

describe('handleSyncFinish', () => {
  it('stores a valid outcome', async () => {
    const outcomes: unknown[] = []
    const response = await handleSyncFinish(
      post({ accepted: 2, error: null }),
      {
        finish: (_at, outcome) => {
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
    const finish = (): Promise<void> => Promise.resolve()
    expect(
      (await handleSyncFinish(post('{'), { finish, secret: SECRET })).status
    ).toBe(400)
    expect(
      (
        await handleSyncFinish(post({ accepted: -1, error: null }), {
          finish,
          secret: SECRET,
        })
      ).status
    ).toBe(400)
  })
})
