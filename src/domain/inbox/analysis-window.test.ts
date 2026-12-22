import { describe, expect, it } from 'vitest'

import { selectAnalysisWindow } from './analysis-window'
import { formatMessageLine } from './prompt'
import type { InboxMessage } from './types'

const msg = (minute: number, body = 'x'): InboxMessage => ({
  body,
  direction: 'in',
  kind: 'text',
  sentAt: new Date(Date.UTC(2026, 11, 15, 12, minute)),
})

const bodies = (messages: readonly InboxMessage[]): string[] =>
  messages.map((m) => m.body)

describe('selectAnalysisWindow', () => {
  it('keeps everything that fits, in chronological order', () => {
    const all = [msg(0, 'a'), msg(1, 'b'), msg(2, 'c')]
    const window = selectAnalysisWindow(all, null, 9000)
    expect(bodies(window.fresh)).toEqual(['a', 'b', 'c'])
    expect(window.previous).toEqual([])
  })

  it('drops the oldest messages once the character budget is spent', () => {
    const all = [msg(0, 'a'), msg(1, 'b'), msg(2, 'c'), msg(3, 'd')]
    const line = formatMessageLine(all[0] as InboxMessage).length + 1
    const window = selectAnalysisWindow(all, null, line * 2, 150)
    expect(bodies(window.fresh)).toEqual(['c', 'd'])
  })

  it('keeps the newest message even if it exceeds the budget, cut to fit', () => {
    const budget = formatMessageLine(msg(1, '')).length + 1 + 100
    const window = selectAnalysisWindow(
      [msg(0, 'a'), msg(1, 'b'.repeat(500))],
      null,
      budget
    )
    expect(window.fresh).toHaveLength(1)
    const kept = window.fresh[0] as InboxMessage
    expect(kept.body).toBe(`${'b'.repeat(99)}…`)
    expect(formatMessageLine(kept).length + 1).toBe(budget)
  })

  it('caps the number of messages', () => {
    const all = Array.from({ length: 10 }, (_, i) => msg(i, String(i)))
    const window = selectAnalysisWindow(all, null, 9000, 4)
    expect(bodies(window.fresh)).toEqual(['6', '7', '8', '9'])
  })

  it('gives fresh messages the budget first and previous ones the rest', () => {
    const all = [
      msg(0, 'old1'),
      msg(1, 'old2'),
      msg(2, 'old3'),
      msg(10, 'new1'),
      msg(11, 'new2'),
    ]
    const cutoff = new Date(Date.UTC(2026, 11, 15, 12, 5))
    const line = formatMessageLine(all[3] as InboxMessage).length + 1
    const tight = selectAnalysisWindow(all, cutoff, line * 2, 150)
    expect(bodies(tight.fresh)).toEqual(['new1', 'new2'])
    expect(tight.previous).toEqual([])

    const roomy = selectAnalysisWindow(all, cutoff, line * 4, 150)
    expect(bodies(roomy.fresh)).toEqual(['new1', 'new2'])
    expect(bodies(roomy.previous)).toEqual(['old2', 'old3'])
  })

  it('limits previous context to 10 messages', () => {
    const old = Array.from({ length: 20 }, (_, i) => msg(i, `o${i}`))
    const window = selectAnalysisWindow(
      [...old, msg(30, 'new')],
      new Date(Date.UTC(2026, 11, 15, 12, 25)),
      9000
    )
    expect(window.previous).toHaveLength(10)
    expect(window.previous.at(-1)?.body).toBe('o19')
  })
})
