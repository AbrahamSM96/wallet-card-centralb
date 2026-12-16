import type { AiQuotaStatus } from '@/domain/inbox/ai-quota'
import { describe, expect, it } from 'vitest'

import {
  describeAiQuota,
  describeRateLimitError,
  describeWhatsAppSync,
  formatMexicoDayLabel,
  formatMexicoTime,
  formatRelativeTime,
  formatWaitDuration,
  isLowConfidence,
} from './inbox-format'

const NOW = new Date('2026-12-15T18:00:00.000Z')

describe('isLowConfidence', () => {
  it('flags drafts below 0.75 only', () => {
    expect(isLowConfidence(0.74)).toBe(true)
    expect(isLowConfidence(0.75)).toBe(false)
    expect(isLowConfidence(0.9)).toBe(false)
  })
})

describe('formatMexicoTime', () => {
  it('uses Mexico City time and a 24-hour clock', () => {
    // 00:05 in Mexico City (UTC-6, no DST since 2022).
    expect(formatMexicoTime(new Date('2026-12-16T06:05:00.000Z'))).toBe('00:05')
    expect(formatMexicoTime(new Date('2026-12-15T20:30:00.000Z'))).toBe('14:30')
  })
})

describe('formatMexicoDayLabel', () => {
  it('says Hoy and Ayer relative to now, then the calendar day', () => {
    expect(
      formatMexicoDayLabel(new Date('2026-12-15T15:00:00.000Z'), NOW)
    ).toBe('Hoy')
    expect(
      formatMexicoDayLabel(new Date('2026-12-14T15:00:00.000Z'), NOW)
    ).toBe('Ayer')
    const older = formatMexicoDayLabel(
      new Date('2026-12-10T15:00:00.000Z'),
      NOW
    )
    expect(older).toMatch(/10/)
    expect(older.toLowerCase()).toContain('diciembre')
  })
})

describe('formatRelativeTime', () => {
  it('counts minutes, hours and days, then falls back to the date', () => {
    expect(formatRelativeTime(new Date(NOW.getTime() - 10_000), NOW)).toBe(
      'hace un momento'
    )
    expect(formatRelativeTime(new Date(NOW.getTime() - 12 * 60_000), NOW)).toBe(
      'hace 12 min'
    )
    expect(
      formatRelativeTime(new Date(NOW.getTime() - 3 * 3_600_000), NOW)
    ).toBe('hace 3 h')
    expect(
      formatRelativeTime(new Date(NOW.getTime() - 2 * 86_400_000), NOW)
    ).toBe('hace 2 d')
    expect(
      formatRelativeTime(new Date(NOW.getTime() - 30 * 86_400_000), NOW)
    ).toMatch(/2026/)
  })
})

describe('describeWhatsAppSync', () => {
  it('warns when the reader never ran', () => {
    const notice = describeWhatsAppSync(null, NOW)
    expect(notice.tone).toBe('warning')
    expect(notice.title).toBe('La Mac no está sincronizando')
  })

  it('shows the age of a recent sync as ok', () => {
    const notice = describeWhatsAppSync(
      {
        lastError: null,
        lastSyncAt: new Date(NOW.getTime() - 3 * 60_000),
        lastSyncCount: 12,
      },
      NOW
    )
    expect(notice).toEqual({
      detail: null,
      title: 'WhatsApp sincronizado hace 3 min',
      tone: 'ok',
    })
  })

  it('warns when the last sync is older than an hour', () => {
    const notice = describeWhatsAppSync(
      {
        lastError: null,
        lastSyncAt: new Date(NOW.getTime() - 61 * 60_000),
        lastSyncCount: 0,
      },
      NOW
    )
    expect(notice.tone).toBe('warning')
    expect(notice.title).toBe('La Mac no está sincronizando')
    expect(notice.detail).toContain('hace 61 min')
  })

  it('surfaces the last reader error even when the sync is fresh', () => {
    const notice = describeWhatsAppSync(
      {
        lastError: 'No pude leer ChatStorage.sqlite',
        lastSyncAt: NOW,
        lastSyncCount: 0,
      },
      NOW
    )
    expect(notice.tone).toBe('warning')
    expect(notice.detail).toContain('No pude leer ChatStorage.sqlite')
  })
})

describe('formatWaitDuration', () => {
  it('formats hours, minutes and seconds in Spanish', () => {
    expect(formatWaitDuration(10_368_000)).toBe('2 h 53 min')
    expect(formatWaitDuration(7_200_000)).toBe('2 h')
    expect(formatWaitDuration(45 * 60_000)).toBe('45 min')
    expect(formatWaitDuration(30_000)).toBe('30 s')
    expect(formatWaitDuration(0)).toBe('1 s')
  })
})

const quota = (overrides: Partial<AiQuotaStatus>): AiQuotaStatus => ({
  limitRequests: 100,
  limitTokens: 8000,
  rateLimitKind: null,
  rateLimitedUntil: null,
  remainingRequests: 88,
  remainingTokens: 4587,
  requestsResetAt: new Date(NOW.getTime() + 10_320_000),
  tokensResetAt: null,
  updatedAt: NOW,
  ...overrides,
})

describe('describeAiQuota', () => {
  it('shows nothing before the first sync', () => {
    expect(describeAiQuota(null, NOW)).toBeNull()
    expect(
      describeAiQuota(
        quota({ limitRequests: null, remainingRequests: null }),
        NOW
      )
    ).toBeNull()
  })

  it('shows the daily requests left with the reset wait', () => {
    expect(describeAiQuota(quota({}), NOW)).toEqual({
      message: 'IA: quedan 88 de 100 análisis hoy · se reinicia en 2 h 52 min',
      tone: 'info',
    })
  })

  it('warns when few analyses remain', () => {
    expect(describeAiQuota(quota({ remainingRequests: 8 }), NOW)).toEqual({
      message:
        'Quedan pocos análisis de IA hoy (8 de 100) · se reinicia en 2 h 52 min',
      tone: 'warning',
    })
  })

  it('reports a reset quota once the reset time has passed', () => {
    expect(
      describeAiQuota(
        quota({ requestsResetAt: new Date(NOW.getTime() - 1) }),
        NOW
      )
    ).toEqual({ message: 'IA: cuota reiniciada', tone: 'info' })
  })

  it('shows the daily limit with the Mexico City reset time', () => {
    const notice = describeAiQuota(
      quota({
        rateLimitKind: 'day',
        rateLimitedUntil: new Date('2026-12-15T21:40:00.000Z'),
      }),
      NOW
    )
    expect(notice).toEqual({
      message:
        'Se acabaron los análisis de IA de hoy (Groq). Se reinicia en 3 h 40 min, aprox. a las 15:40.',
      tone: 'warning',
    })
  })

  it('shows the minute limit and ignores an expired window', () => {
    expect(
      describeAiQuota(
        quota({
          rateLimitKind: 'minute',
          rateLimitedUntil: new Date(NOW.getTime() + 30_000),
        }),
        NOW
      )?.message
    ).toBe('La IA llegó a su límite por minuto. Vuelve a intentar en 30 s.')
    expect(
      describeAiQuota(
        quota({
          rateLimitKind: 'minute',
          rateLimitedUntil: new Date(NOW.getTime() - 1000),
        }),
        NOW
      )?.tone
    ).toBe('info')
  })
})

describe('describeRateLimitError', () => {
  it('includes the wait when the provider sent one', () => {
    expect(describeRateLimitError(30, NOW)).toBe(
      'La IA llegó a su límite por minuto. Vuelve a intentar en 30 s.'
    )
    expect(describeRateLimitError(10_000, NOW)).toContain('2 h 47 min')
  })

  it('falls back to a generic message without retry-after', () => {
    expect(describeRateLimitError(null, NOW)).toBe(
      'La IA llegó a su límite por minuto. Intenta de nuevo en un minuto.'
    )
  })
})
