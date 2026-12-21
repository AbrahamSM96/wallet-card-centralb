import { env } from '@/config/env'
import type {
  CalendarEvent,
  OrderCalendarClient,
} from '@/domain/orders/calendar-sync'
import { GoogleCalendarAuthClient } from '@/infrastructure/calendar/google/google-calendar-auth-client'
import { GoogleCalendarClient } from '@/infrastructure/calendar/google/google-calendar-client'
import {
  getGoogleCalendarConfig,
  isGoogleCalendarEnabled,
} from '@/infrastructure/calendar/google/google-calendar-config'
import { OrderCalendarSync } from '@/infrastructure/calendar/order-calendar-sync'
import {
  listOrderIdsNeedingCalendarSync,
  loadOrderForCalendar,
  recordCalendarStatus,
  saveCalendarSync,
} from '@/infrastructure/db/order-calendar'
import { scheduleAfterResponse } from '@/infrastructure/next-after-scheduler'
import { mexicoCityToday } from '@/lib/order-dates'

/**
 * Builds the Google client on first use, so a bad credential becomes a
 * recorded sync error instead of a crash while the module loads.
 */
class LazyGoogleCalendarClient implements OrderCalendarClient {
  readonly #factory: () => GoogleCalendarClient

  /**
   * Keeps the factory that builds the real client.
   *
   * @param factory - Builds the Google client, throwing on bad credentials.
   */
  constructor(factory: () => GoogleCalendarClient) {
    this.#factory = factory
  }

  /**
   * Creates an event.
   *
   * @param event - Provider-neutral event.
   */
  create(event: CalendarEvent): Promise<string> {
    return this.#factory().create(event)
  }

  /**
   * Deletes an event.
   *
   * @param eventId - Google event id.
   */
  remove(eventId: string): Promise<void> {
    return this.#factory().remove(eventId)
  }

  /**
   * Replaces an event.
   *
   * @param eventId - Google event id.
   * @param event - Provider-neutral event.
   */
  update(eventId: string, event: CalendarEvent): Promise<boolean> {
    return this.#factory().update(eventId, event)
  }
}

export const orderCalendarSync = new OrderCalendarSync({
  appUrl: env.APP_URL,
  client: isGoogleCalendarEnabled()
    ? new LazyGoogleCalendarClient(googleClient)
    : null,
  store: {
    listOrderIdsNeedingSync: listOrderIdsNeedingCalendarSync,
    loadOrder: loadOrderForCalendar,
    recordStatus: recordCalendarStatus,
    saveSync: saveCalendarSync,
  },
  today: mexicoCityToday,
})

/**
 * Schedules a calendar sync of one order after the response is sent.
 *
 * Does nothing when no calendar is configured. Failures are recorded by
 * `syncOrder`, so the scheduled task never rejects.
 *
 * @param orderId - Order whose event should be refreshed.
 */
export function scheduleOrderCalendarSync(orderId: string): void {
  if (!orderCalendarSync.enabled) return
  void scheduleAfterResponse(async () => {
    await orderCalendarSync.syncOrder(orderId)
  })
}

/** Returns the Google client for the configured calendar. */
function googleClient(): GoogleCalendarClient {
  const config = getGoogleCalendarConfig()
  if (!config) throw new Error('Google Calendar is not configured')
  const auth = GoogleCalendarAuthClient.for(config.serviceAccount)
  return new GoogleCalendarClient({
    calendarId: config.calendarId,
    getAccessToken: auth.getAccessToken.bind(auth),
  })
}
