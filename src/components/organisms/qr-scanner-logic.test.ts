import { describe, expect, it } from 'vitest'

import { mapCameraFailure, shouldResolveScan } from './qr-scanner-logic'

describe('mapCameraFailure', () => {
  it('prioritizes an insecure context', () => {
    expect(mapCameraFailure(new Error('anything'), false)).toMatchObject({
      kind: 'insecure',
    })
  })

  it('maps permission and camera availability failures', () => {
    expect(
      mapCameraFailure(new Error('Permission denied'), true)
    ).toMatchObject({ kind: 'permission' })
    expect(mapCameraFailure(new Error('Camera not found'), true)).toMatchObject(
      {
        kind: 'no-camera',
      }
    )
  })

  it('keeps an actionable fallback for unknown errors', () => {
    expect(mapCameraFailure(new Error('Unexpected'), true)).toMatchObject({
      kind: 'unknown',
    })
  })
})

describe('shouldResolveScan', () => {
  it('accepts a new idle code', () => {
    expect(
      shouldResolveScan({ lastCode: null, resolving: false }, 'CB-6X4F')
    ).toBe(true)
  })

  it('ignores callbacks while resolving and repeated codes', () => {
    expect(
      shouldResolveScan({ lastCode: null, resolving: true }, 'CB-6X4F')
    ).toBe(false)
    expect(
      shouldResolveScan({ lastCode: 'CB-6X4F', resolving: false }, 'CB-6X4F')
    ).toBe(false)
  })
})
