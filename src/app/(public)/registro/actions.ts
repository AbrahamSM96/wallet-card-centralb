'use server'

import { claimExpiration } from '@/domain/loyalty/claim-expiration'
import { LoyaltyError } from '@/domain/loyalty/errors'
import { customerRegistrationSchema } from '@/domain/referrals/customer-registration'
import { PUBLIC_REGISTRATIONS_PER_HOUR } from '@/domain/referrals/public-registration-policy'
import { publicFormRateLimiter } from '@/infrastructure/auth/login-rate-limiter'
import { linkOrphanOrdersByPhone } from '@/infrastructure/db/orders'
import {
  getPublicRegistrationSettings,
  hasReachedPublicRegistrationLimit,
} from '@/infrastructure/db/public-referrals'
import { loyaltyService } from '@/infrastructure/loyalty-service'
import { ServerLogger } from '@/infrastructure/server-logger'
import { headers } from 'next/headers'
import { redirect } from 'next/navigation'

export type PublicRegistrationActionState = {
  error?: string
}

/**
 * Registers a public customer and redirects to the one-time wallet claim.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted public registration form.
 */
export async function registerPublicCustomerAction(
  _previousState: PublicRegistrationActionState,
  formData: FormData
): Promise<PublicRegistrationActionState> {
  const parsed = customerRegistrationSchema.safeParse({
    birthday: formData.get('birthday'),
    email: formData.get('email'),
    honeypot: formData.get('website'),
    name: formData.get('name'),
    phone: formData.get('phone'),
    privacyAccepted: formData.get('privacyAccepted'),
  })
  if (!parsed.success) {
    return { error: 'Revisa los datos y acepta el aviso de privacidad.' }
  }

  const requestHeaders = await headers()
  const address =
    requestHeaders.get('x-forwarded-for')?.split(',')[0]?.trim() || 'unknown'
  if (!publicFormRateLimiter.consume(`registro:${address}`)) {
    return { error: 'Demasiados intentos. Intenta más tarde.' }
  }

  const registrationSettings = await getPublicRegistrationSettings()
  if (!registrationSettings.enabled) {
    return {
      error: 'El registro no está disponible por ahora. Pídela en la tienda.',
    }
  }
  if (await hasReachedPublicRegistrationLimit(PUBLIC_REGISTRATIONS_PER_HOUR)) {
    return {
      error: 'Estamos recibiendo muchos registros. Intenta en un rato.',
    }
  }

  let claimToken: string
  let customerId: string
  try {
    const result = await loyaltyService.registerCustomer({
      birthday: parsed.data.birthday,
      claimExpiresAt: claimExpiration(),
      email: parsed.data.email,
      name: parsed.data.name,
      phone: parsed.data.phone,
      privacyAcceptedAt: new Date(),
      source: 'public',
    })
    claimToken = result.claimToken
    customerId = result.card.customerId
  } catch (error) {
    return { error: publicRegistrationErrorMessage(error) }
  }

  // The card already exists, so a failed link must not block the claim.
  await linkOrphanOrdersByPhone(customerId, parsed.data.phone).catch(
    (error: unknown) => {
      new ServerLogger().error('Orders could not be linked', error)
    }
  )

  redirect(`/c/${claimToken}`)
}

/**
 * Converts expected public registration failures into non-sensitive messages.
 *
 * @param error - Unknown registration failure.
 */
function publicRegistrationErrorMessage(error: unknown): string {
  if (
    error instanceof LoyaltyError &&
    error.code === 'CUSTOMER_ALREADY_EXISTS'
  ) {
    return 'Ya tienes una tarjeta con ese teléfono o correo. Pídela en la tienda.'
  }
  return 'No pudimos crear tu tarjeta. Intenta de nuevo.'
}
