import type {
  CalendarEvent,
  OrderCalendarClient,
} from '@/domain/orders/calendar-sync'

const CALENDAR_API = 'https://www.googleapis.com/calendar/v3/calendars'
const TIME_ZONE = 'America/Mexico_City'
const MAX_ERROR_DETAIL = 200

type GoogleCalendarClientOptions = {
  calendarId: string
  fetchImplementation?: typeof fetch
  getAccessToken: () => Promise<string>
}

type GoogleEventBody = {
  description: string
  end: { date?: string; dateTime?: string; timeZone?: string }
  extendedProperties: { private: { orderId: string } }
  start: { date?: string; dateTime?: string; timeZone?: string }
  summary: string
}

/** A Calendar API call that failed with an unexpected status. */
export class GoogleCalendarApiError extends Error {
  readonly status: number

  /**
   * Creates an error that keeps the HTTP status and a short detail.
   *
   * @param status - HTTP status returned by Google.
   * @param detail - Trimmed response text.
   */
  constructor(status: number, detail: string) {
    super(`Google Calendar request failed (${status}): ${detail}`)
    this.name = 'GoogleCalendarApiError'
    this.status = status
  }
}

/** Creates, replaces and deletes events through the Calendar REST API. */
export class GoogleCalendarClient implements OrderCalendarClient {
  readonly #calendarId: string
  readonly #fetch: typeof fetch
  readonly #getAccessToken: () => Promise<string>

  /**
   * Creates the client for one calendar.
   *
   * @param options - Calendar, token source and optional fetch override.
   * @param options.calendarId - Target calendar id.
   * @param options.fetchImplementation - Replaceable `fetch`, for tests.
   * @param options.getAccessToken - Returns an OAuth access token.
   */
  constructor({
    calendarId,
    fetchImplementation,
    getAccessToken,
  }: GoogleCalendarClientOptions) {
    this.#calendarId = calendarId
    this.#fetch = fetchImplementation ?? fetch
    this.#getAccessToken = getAccessToken
  }

  /**
   * Inserts an event and returns its id.
   *
   * @param event - Provider-neutral event.
   */
  async create(event: CalendarEvent): Promise<string> {
    const response = await this.#request('POST', '', toGoogleEvent(event))
    if (!response.ok) throw await toApiError(response)
    const body = (await response.json()) as { id?: unknown }
    if (typeof body.id !== 'string') {
      throw new Error('Google Calendar did not return an event id')
    }
    return body.id
  }

  /**
   * Deletes an event; 404 and 410 mean it is already gone.
   *
   * @param eventId - Google event id.
   */
  async remove(eventId: string): Promise<void> {
    const response = await this.#request(
      'DELETE',
      `/${encodeURIComponent(eventId)}`
    )
    if (response.ok || response.status === 404 || response.status === 410) {
      return
    }
    throw await toApiError(response)
  }

  /**
   * Replaces an event; returns false when it was deleted or never existed.
   *
   * @param eventId - Google event id.
   * @param event - Provider-neutral event.
   */
  async update(eventId: string, event: CalendarEvent): Promise<boolean> {
    const response = await this.#request(
      'PUT',
      `/${encodeURIComponent(eventId)}`,
      toGoogleEvent(event)
    )
    if (response.status === 404 || response.status === 410) return false
    if (!response.ok) throw await toApiError(response)
    // A deleted event can still be fetched in the "cancelled" state.
    const body = (await response.json()) as { status?: unknown }
    return body.status !== 'cancelled'
  }

  /**
   * Sends one authenticated request to the events collection.
   *
   * @param method - HTTP method.
   * @param path - Path after `/events`, e.g. `/abc`.
   * @param body - JSON body, when the call has one.
   */
  async #request(
    method: 'DELETE' | 'POST' | 'PUT',
    path: string,
    body?: GoogleEventBody
  ): Promise<Response> {
    const token = await this.#getAccessToken()
    const url = `${CALENDAR_API}/${encodeURIComponent(this.#calendarId)}/events${path}`
    return this.#fetch(url, {
      body: body ? JSON.stringify(body) : undefined,
      headers: {
        authorization: `Bearer ${token}`,
        ...(body ? { 'content-type': 'application/json' } : {}),
      },
      method,
    })
  }
}

/**
 * Maps the neutral event to the Calendar API body.
 *
 * @param event - Provider-neutral event.
 */
function toGoogleEvent(event: CalendarEvent): GoogleEventBody {
  const { timing } = event
  const common = {
    description: event.description,
    extendedProperties: { private: { orderId: event.orderId } },
    summary: event.summary,
  }
  if (timing.allDay) {
    return {
      ...common,
      end: { date: timing.endDate },
      start: { date: timing.startDate },
    }
  }
  return {
    ...common,
    end: { dateTime: timing.end, timeZone: TIME_ZONE },
    start: { dateTime: timing.start, timeZone: TIME_ZONE },
  }
}

/**
 * Wraps a failed response into a typed error.
 *
 * @param response - Non-success response.
 */
async function toApiError(response: Response): Promise<GoogleCalendarApiError> {
  const text = await response.text().catch(() => '')
  return new GoogleCalendarApiError(
    response.status,
    text.slice(0, MAX_ERROR_DETAIL)
  )
}
