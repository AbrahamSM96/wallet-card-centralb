import { describe, expect, it } from 'vitest'

import { normalizePublicCode } from './public-code'

describe('normalizePublicCode', () => {
  it.each([
    ['cb-6x4f', 'CB-6X4F'],
    ['  cb 6x4f  ', 'CB-6X4F'],
    ['cb6x4f', 'CB-6X4F'],
    [' C B - 6 X 4 F ', 'CB-6X4F'],
  ])('normalizes %s', (raw, expected) => {
    expect(normalizePublicCode(raw)).toBe(expected)
  })

  it.each([
    '',
    'CB-123',
    'CB-12345',
    'CB-10OI',
    'XX-6X4F',
    'https://example.com/CB-6X4F',
    'tarjeta CB-6X4F',
  ])('rejects invalid or unrelated payload %s', (raw) => {
    expect(normalizePublicCode(raw)).toBeNull()
  })
})
