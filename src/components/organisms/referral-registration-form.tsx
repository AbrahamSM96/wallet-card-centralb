'use client'

import { registerReferralAction } from '@/app/(public)/r/[code]/actions'
import { PublicCustomerRegistrationForm } from '@/components/organisms/public-customer-registration-form'

type ReferralRegistrationFormProps = {
  referrerPublicCode: string
}

/**
 * Registers a referred customer with privacy and anti-spam controls.
 *
 * @param props - Referral code from the validated route.
 * @param props.referrerPublicCode - Active referrer card code.
 */
export function ReferralRegistrationForm({
  referrerPublicCode,
}: ReferralRegistrationFormProps): React.JSX.Element {
  return (
    <PublicCustomerRegistrationForm
      action={registerReferralAction}
      hiddenFields={{ referrerPublicCode }}
    />
  )
}
