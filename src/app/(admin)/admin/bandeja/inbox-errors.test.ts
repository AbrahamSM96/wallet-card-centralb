import { InboxError } from '@/domain/inbox/errors'
import { describe, expect, it } from 'vitest'

import { toSpanishInboxError } from './inbox-errors'

describe('toSpanishInboxError', () => {
  it('tells the admin a conversation is too large for the AI', () => {
    expect(
      toSpanishInboxError(new InboxError('AI_REQUEST_TOO_LARGE', 'too big'))
    ).toBe(
      'Esta conversación es muy grande para la IA: pide más tokens de los que permite el plan. Crea el pedido a mano.'
    )
  })
})
