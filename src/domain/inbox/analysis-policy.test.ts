import { describe, expect, it } from 'vitest'

import {
  isDueForAnalysis,
  selectDueConversations,
  selectPendingForQueue,
} from './analysis-policy'
import type { AnalysisCandidate } from './repositories'

const NOW = new Date('2026-12-15T18:00:00Z')
const minutesAgo = (minutes: number): Date =>
  new Date(NOW.getTime() - minutes * 60_000)

const candidate = (
  overrides: Partial<AnalysisCandidate> & { id: string }
): AnalysisCandidate => ({
  analysisFailedAt: null,
  analysisFailures: 0,
  analysisRequestedAt: null,
  analyzedThroughAt: null,
  lastMessageAt: minutesAgo(30),
  ...overrides,
})

describe('isDueForAnalysis', () => {
  it('waits until the chat calmed down for 15 minutes', () => {
    expect(
      isDueForAnalysis(
        candidate({ id: 'a', lastMessageAt: minutesAgo(14) }),
        NOW
      )
    ).toBe(false)
    expect(
      isDueForAnalysis(
        candidate({ id: 'a', lastMessageAt: minutesAgo(15) }),
        NOW
      )
    ).toBe(true)
  })

  it('skips conversations the model already saw', () => {
    const last = minutesAgo(60)
    expect(
      isDueForAnalysis(
        candidate({ analyzedThroughAt: last, id: 'a', lastMessageAt: last }),
        NOW
      )
    ).toBe(false)
    expect(
      isDueForAnalysis(
        candidate({
          analyzedThroughAt: minutesAgo(90),
          id: 'a',
          lastMessageAt: last,
        }),
        NOW
      )
    ).toBe(true)
  })

  it('lets an explicit request bypass the calm rule and the age limit', () => {
    expect(
      isDueForAnalysis(
        candidate({
          analysisRequestedAt: NOW,
          id: 'a',
          lastMessageAt: minutesAgo(1),
        }),
        NOW
      )
    ).toBe(true)
    expect(
      isDueForAnalysis(
        candidate({ id: 'a', lastMessageAt: minutesAgo(60 * 24 * 30) }),
        NOW
      )
    ).toBe(false)
  })
})

describe('failure backoff', () => {
  const base = { id: 'a', lastMessageAt: minutesAgo(30) }

  it('waits 15 minutes after the first failure, then 30, then 60', () => {
    const due = (failures: number, failedMinutesAgo: number): boolean =>
      isDueForAnalysis(
        candidate({
          ...base,
          analysisFailedAt: minutesAgo(failedMinutesAgo),
          analysisFailures: failures,
        }),
        NOW
      )
    expect(due(1, 14)).toBe(false)
    expect(due(1, 15)).toBe(true)
    expect(due(2, 29)).toBe(false)
    expect(due(2, 30)).toBe(true)
  })

  it('stops after three failures until new messages arrive', () => {
    const failed = candidate({
      ...base,
      analysisFailedAt: minutesAgo(600),
      analysisFailures: 3,
      lastMessageAt: minutesAgo(700),
    })
    expect(isDueForAnalysis(failed, NOW)).toBe(false)
    expect(
      isDueForAnalysis({ ...failed, lastMessageAt: minutesAgo(30) }, NOW)
    ).toBe(true)
  })

  it('lets an explicit request override any backoff', () => {
    expect(
      isDueForAnalysis(
        candidate({
          ...base,
          analysisFailedAt: minutesAgo(1),
          analysisFailures: 5,
          analysisRequestedAt: NOW,
        }),
        NOW
      )
    ).toBe(true)
  })
})

describe('selectDueConversations', () => {
  it('puts requests first, then newest, and respects the limit', () => {
    const picked = selectDueConversations(
      [
        candidate({ id: 'old', lastMessageAt: minutesAgo(600) }),
        candidate({ id: 'new', lastMessageAt: minutesAgo(20) }),
        candidate({
          analysisRequestedAt: NOW,
          id: 'asked',
          lastMessageAt: minutesAgo(2000),
        }),
        candidate({ id: 'busy', lastMessageAt: minutesAgo(3) }),
      ],
      NOW,
      3
    )
    expect(picked.map((c) => c.id)).toEqual(['asked', 'new', 'old'])
  })
})

describe('selectPendingForQueue', () => {
  it('ignores the calm rule but keeps the age limit and failure stop', () => {
    const picked = selectPendingForQueue(
      [
        candidate({ id: 'active', lastMessageAt: minutesAgo(2) }),
        candidate({ id: 'old', lastMessageAt: minutesAgo(15 * 24 * 60) }),
        candidate({
          analysisFailedAt: minutesAgo(10),
          analysisFailures: 3,
          id: 'stuck',
          lastMessageAt: minutesAgo(20),
        }),
        candidate({ analysisRequestedAt: minutesAgo(1), id: 'queued' }),
        candidate({
          analyzedThroughAt: minutesAgo(30),
          id: 'seen',
          lastMessageAt: minutesAgo(30),
        }),
      ],
      NOW
    )
    expect(picked.map((c) => c.id)).toEqual(['active'])
  })
})
