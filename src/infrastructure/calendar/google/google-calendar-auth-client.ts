import { GoogleAuth } from 'google-auth-library'

import type { GoogleCalendarServiceAccount } from './google-calendar-config'

const GOOGLE_CALENDAR_SCOPE = 'https://www.googleapis.com/auth/calendar.events'

/** Reuses Google OAuth credentials per process for the Calendar REST API. */
export class GoogleCalendarAuthClient {
  static #instance: GoogleCalendarAuthClient | null = null

  readonly #auth: GoogleAuth

  /**
   * Returns the process-wide Google auth singleton.
   *
   * @param serviceAccount - Validated Google service account credentials.
   */
  static for(
    serviceAccount: GoogleCalendarServiceAccount
  ): GoogleCalendarAuthClient {
    GoogleCalendarAuthClient.#instance ??= new GoogleCalendarAuthClient(
      serviceAccount
    )
    return GoogleCalendarAuthClient.#instance
  }

  /**
   * Creates the singleton around one service account.
   *
   * @param serviceAccount - Validated Google service account credentials.
   */
  private constructor(serviceAccount: GoogleCalendarServiceAccount) {
    this.#auth = new GoogleAuth({
      credentials: serviceAccount,
      scopes: [GOOGLE_CALENDAR_SCOPE],
    })
  }

  /** Returns an OAuth access token for the Calendar events API. */
  async getAccessToken(): Promise<string> {
    const client = await this.#auth.getClient()
    const accessToken = await client.getAccessToken()
    if (!accessToken.token) {
      throw new Error('Google Calendar OAuth did not return an access token')
    }
    return accessToken.token
  }
}
