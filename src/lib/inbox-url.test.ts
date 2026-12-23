import { describe, expect, it } from 'vitest'

import { conversationHref } from './inbox-url'

const ID = '0b7a8f0e-4a51-4f0c-9b8e-2f1d3c4b5a69'

describe('conversationHref', () => {
  it('opens the list alone without an id', () => {
    expect(conversationHref(null)).toBe('/admin/bandeja?tab=conversaciones')
  })

  it('keeps the search text next to the selected conversation', () => {
    expect(conversationHref(ID, { query: 'ana lópez' })).toBe(
      `/admin/bandeja?tab=conversaciones&q=ana+l%C3%B3pez&c=${ID}`
    )
  })

  it('adds the older-messages cursor only with an id', () => {
    const before = new Date('2026-12-20T18:00:00.000Z')
    expect(conversationHref(ID, { before })).toBe(
      `/admin/bandeja?tab=conversaciones&c=${ID}&antes=2026-12-20T18%3A00%3A00.000Z`
    )
    expect(conversationHref(null, { before })).toBe(
      '/admin/bandeja?tab=conversaciones'
    )
  })
})
