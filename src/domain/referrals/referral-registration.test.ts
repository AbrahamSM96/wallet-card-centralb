import { describe, expect, it } from 'vitest'

import { customerRegistrationSchema } from './customer-registration'
import { referralRegistrationSchema } from './referral-registration'

const validInput = {
  birthday: '1990-05-10',
  email: 'referred@example.com',
  honeypot: '',
  name: 'Cliente Referido',
  phone: '771 123 4567',
  privacyAccepted: 'on',
  referrerPublicCode: 'CB-2345',
}

describe('referralRegistrationSchema', () => {
  it('extends the shared customer schema with a referral code', () => {
    const { referrerPublicCode: _code, ...customerInput } = validInput
    expect(customerRegistrationSchema.safeParse(customerInput).success).toBe(
      true
    )
    expect(referralRegistrationSchema.safeParse(customerInput).success).toBe(
      false
    )
  })

  it('requires privacy acceptance', () => {
    expect(
      referralRegistrationSchema.safeParse({
        ...validInput,
        privacyAccepted: undefined,
      }).success
    ).toBe(false)
  })

  it('rejects a filled anti-spam honeypot', () => {
    expect(
      referralRegistrationSchema.safeParse({
        ...validInput,
        honeypot: 'https://spam.example',
      }).success
    ).toBe(false)
  })
})
