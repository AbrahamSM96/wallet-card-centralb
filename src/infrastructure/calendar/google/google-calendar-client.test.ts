import type { CalendarEvent } from '@/domain/orders/calendar-sync'
import { describe, expect, it } from 'vitest'

import { GoogleCalendarClient } from './google-calendar-client'

const timed: CalendarEvent = {
  description: 'Detalle',
  orderId: 'order-1',
  summary: 'P-000142 · Ana',
  timing: {
    allDay: false,
    end: '2026-12-24T17:30:00',
    start: '2026-12-24T16:30:00',
  },
}

type Call = { body: unknown; method: string; url: string }

/**
 * Builds a client over a scripted fetch.
 *
 * @param responses - Responses returned in order.
 */
function setup(responses: Response[]): {
  calls: Call[]
  client: GoogleCalendarClient
} {
  const calls: Call[] = []
  const queue = [...responses]
  const fetchImplementation = (
    input: string,
    init?: RequestInit
  ): Promise<Response> => {
    calls.push({
      body: typeof init?.body === 'string' ? JSON.parse(init.body) : undefined,
      method: init?.method ?? 'GET',
      url: input,
    })
    const next = queue.shift()
    if (!next) throw new Error('Unexpected request')
    return Promise.resolve(next)
  }
  return {
    calls,
    client: new GoogleCalendarClient({
      calendarId: 'cal@group.calendar.google.com',
      fetchImplementation: fetchImplementation as unknown as typeof fetch,
      getAccessToken: () => Promise.resolve('token'),
    }),
  }
}

/**
 * Builds a JSON response.
 *
 * @param status - HTTP status.
 * @param body - JSON payload.
 */
function json(status: number, body: unknown = {}): Response {
  return new Response(JSON.stringify(body), { status })
}

describe('GoogleCalendarClient', () => {
  it('inserts a timed event in Mexico City time and returns its id', async () => {
    const { calls, client } = setup([json(200, { id: 'evt-1' })])

    await expect(client.create(timed)).resolves.toBe('evt-1')
    expect(calls[0]?.method).toBe('POST')
    expect(calls[0]?.url).toBe(
      'https://www.googleapis.com/calendar/v3/calendars/cal%40group.calendar.google.com/events'
    )
    expect(calls[0]?.body).toMatchObject({
      end: { dateTime: '2026-12-24T17:30:00', timeZone: 'America/Mexico_City' },
      extendedProperties: { private: { orderId: 'order-1' } },
      start: {
        dateTime: '2026-12-24T16:30:00',
        timeZone: 'America/Mexico_City',
      },
    })
  })

  it('sends all-day events with plain dates', async () => {
    const { calls, client } = setup([json(200, { id: 'evt-1' })])
    await client.create({
      ...timed,
      timing: { allDay: true, endDate: '2026-12-25', startDate: '2026-12-24' },
    })

    expect(calls[0]?.body).toMatchObject({
      end: { date: '2026-12-25' },
      start: { date: '2026-12-24' },
    })
  })

  it('reports a missing event on update (404, 410 or cancelled)', async () => {
    const { client } = setup([
      json(404),
      json(410),
      json(200, { status: 'cancelled' }),
    ])

    await expect(client.update('evt', timed)).resolves.toBe(false)
    await expect(client.update('evt', timed)).resolves.toBe(false)
    await expect(client.update('evt', timed)).resolves.toBe(false)
  })

  it('returns true when an update succeeds', async () => {
    const { calls, client } = setup([json(200, { status: 'confirmed' })])

    await expect(client.update('evt', timed)).resolves.toBe(true)
    expect(calls[0]?.method).toBe('PUT')
  })

  it('treats 404 and 410 as success on delete', async () => {
    const { client } = setup([
      new Response(null, { status: 204 }),
      json(404),
      json(410),
    ])

    await expect(client.remove('evt')).resolves.toBeUndefined()
    await expect(client.remove('evt')).resolves.toBeUndefined()
    await expect(client.remove('evt')).resolves.toBeUndefined()
  })

  it('throws on other failures', async () => {
    const { client } = setup([json(403, { error: 'forbidden' })])

    await expect(client.remove('evt')).rejects.toThrow('(403)')
  })
})
