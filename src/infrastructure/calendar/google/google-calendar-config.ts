import { env } from '@/config/env'
import { z } from 'zod'

const serviceAccountSchema = z.object({
  client_email: z.email(),
  private_key: z.string().min(1),
})

export type GoogleCalendarServiceAccount = z.infer<typeof serviceAccountSchema>

export type GoogleCalendarConfig = {
  calendarId: string
  serviceAccount: GoogleCalendarServiceAccount
}

/** Indicates that the calendar id is set but the credentials are unusable. */
export class GoogleCalendarConfigurationError extends Error {
  /** Creates a stable, user-safe configuration error. */
  constructor() {
    super(
      'Google Calendar credentials are missing or invalid. Check GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64.'
    )
    this.name = 'GoogleCalendarConfigurationError'
  }
}

/** Whether calendar sync is switched on (a calendar id is configured). */
export function isGoogleCalendarEnabled(): boolean {
  return Boolean(env.GOOGLE_CALENDAR_ID)
}

/**
 * Loads the calendar id and service account, or null when sync is off.
 *
 * Throws only when a calendar id exists but the credentials cannot be used.
 */
export function getGoogleCalendarConfig(): GoogleCalendarConfig | null {
  const calendarId = env.GOOGLE_CALENDAR_ID
  if (!calendarId) return null

  const encoded = env.GOOGLE_WALLET_SERVICE_ACCOUNT_BASE64
  if (!encoded) throw new GoogleCalendarConfigurationError()
  try {
    const serviceAccount = serviceAccountSchema.parse(
      JSON.parse(Buffer.from(encoded, 'base64').toString('utf8'))
    )
    return { calendarId, serviceAccount }
  } catch {
    throw new GoogleCalendarConfigurationError()
  }
}
