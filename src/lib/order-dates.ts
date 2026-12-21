const MEXICO_CITY_TIME_ZONE = 'America/Mexico_City'

export type DeliveryDayChip = 'today' | 'tomorrow' | 'week'

/**
 * Returns today's calendar date in Mexico City as YYYY-MM-DD.
 *
 * @param now - Instant to convert; defaults to the current time.
 */
export function mexicoCityToday(now: Date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    day: '2-digit',
    month: '2-digit',
    timeZone: MEXICO_CITY_TIME_ZONE,
    year: 'numeric',
  }).formatToParts(now)
  /**
   * Reads one calendar part of the formatted date.
   *
   * @param type - Part to read.
   */
  const read = (type: Intl.DateTimeFormatPartTypes): string =>
    parts.find((part) => part.type === type)?.value ?? ''
  return `${read('year')}-${read('month')}-${read('day')}`
}

/**
 * Adds whole days to a YYYY-MM-DD calendar date.
 *
 * @param isoDate - Calendar date in YYYY-MM-DD form.
 * @param days - Days to add; may be negative.
 */
export function addIsoDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`)
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}

/**
 * Computes the inclusive delivery window behind a quick day chip.
 *
 * "Esta semana" runs from today through the coming Sunday.
 *
 * @param chip - Quick chip chosen in the panel.
 * @param today - Today's date in YYYY-MM-DD form.
 */
export function deliveryWindow(
  chip: DeliveryDayChip,
  today: string
): { from: string; to: string } {
  if (chip === 'today') return { from: today, to: today }
  if (chip === 'tomorrow') {
    const tomorrow = addIsoDays(today, 1)
    return { from: tomorrow, to: tomorrow }
  }
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  return { from: today, to: addIsoDays(today, (7 - weekday) % 7) }
}

/**
 * Finds which quick day chip, if any, matches the current delivery window.
 *
 * @param from - Inclusive lower bound from the URL, or null.
 * @param to - Inclusive upper bound from the URL, or null.
 * @param today - Today's date in YYYY-MM-DD form.
 */
export function activeDeliveryChip(
  from: string | null,
  to: string | null,
  today: string
): DeliveryDayChip | 'all' | 'custom' {
  if (!from && !to) return 'all'
  const chips: DeliveryDayChip[] = ['today', 'tomorrow', 'week']
  const match = chips.find((chip) => {
    const window = deliveryWindow(chip, today)
    return window.from === from && window.to === to
  })
  return match ?? 'custom'
}

/**
 * Formats a delivery date for list rows, e.g. "vie 4 dic".
 *
 * @param isoDate - Delivery date in YYYY-MM-DD form.
 */
export function formatDeliveryDate(isoDate: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    weekday: 'short',
  }).format(new Date(`${isoDate}T12:00:00Z`))
}

/**
 * Formats a stored instant as a calendar date in Mexico City.
 *
 * @param date - Instant to format.
 */
export function formatMexicoDate(date: Date): string {
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: MEXICO_CITY_TIME_ZONE,
    year: 'numeric',
  }).format(date)
}

const MONTH_KEY_PATTERN = /^(\d{4})-(0[1-9]|1[0-2])$/

/**
 * Computes the Monday-to-Sunday week that contains a date.
 *
 * @param today - Calendar date in YYYY-MM-DD form.
 */
export function isoWeekRange(today: string): { from: string; to: string } {
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay()
  const sinceMonday = (weekday + 6) % 7
  const from = addIsoDays(today, -sinceMonday)
  return { from, to: addIsoDays(from, 6) }
}

/**
 * Computes the first and last calendar day of a month.
 *
 * @param month - Month key in YYYY-MM form.
 */
export function monthRange(month: string): { from: string; to: string } {
  const from = `${month}-01`
  const nextMonth = new Date(`${from}T00:00:00Z`)
  nextMonth.setUTCMonth(nextMonth.getUTCMonth() + 1)
  return { from, to: addIsoDays(nextMonth.toISOString().slice(0, 10), -1) }
}

/**
 * Shifts a month key by whole months.
 *
 * @param month - Month key in YYYY-MM form.
 * @param delta - Months to add; may be negative.
 */
export function addMonths(month: string, delta: number): string {
  const date = new Date(`${month}-01T00:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + delta)
  return date.toISOString().slice(0, 7)
}

/**
 * Lists the last N month keys, oldest first, ending at a given month.
 *
 * @param endMonth - Last month key (YYYY-MM) of the list.
 * @param count - How many months to return.
 */
export function lastMonthKeys(endMonth: string, count: number): string[] {
  return Array.from({ length: count }, (_, index) =>
    addMonths(endMonth, index - (count - 1))
  )
}

/**
 * Validates a `?mes=YYYY-MM` value, falling back to the current month.
 *
 * Malformed values are rejected; months after the current one are rejected
 * too unless `allowFuture` is set (the calendar looks ahead, reports do not).
 *
 * @param value - Raw query value.
 * @param today - Today's date in YYYY-MM-DD form.
 * @param options - Optional behaviour switches.
 * @param options.allowFuture - Keep months after the current one.
 */
export function parseMonthParam(
  value: string | null | undefined,
  today: string,
  options: { allowFuture?: boolean } = {}
): string {
  const currentMonth = today.slice(0, 7)
  if (!value || !MONTH_KEY_PATTERN.test(value)) return currentMonth
  if (options.allowFuture) return value
  return value > currentMonth ? currentMonth : value
}

/**
 * Computes the Monday-to-Sunday weeks that cover a whole month.
 *
 * @param month - Month key in YYYY-MM form.
 */
export function monthGridRange(month: string): { from: string; to: string } {
  const range = monthRange(month)
  return {
    from: isoWeekRange(range.from).from,
    to: isoWeekRange(range.to).to,
  }
}

/**
 * Formats a month key as a Spanish label, e.g. "diciembre 2026".
 *
 * @param month - Month key in YYYY-MM form.
 */
export function formatMonthLabel(month: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    month: 'long',
    timeZone: 'UTC',
    year: 'numeric',
  })
    .format(new Date(`${month}-01T12:00:00Z`))
    .replace(' de ', ' ')
}

/**
 * Formats a Monday-to-Sunday range, e.g. "lun 15 – dom 21 dic".
 *
 * @param from - First day in YYYY-MM-DD form.
 * @param to - Last day in YYYY-MM-DD form.
 */
export function formatWeekRange(from: string, to: string): string {
  const day = new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    timeZone: 'UTC',
    weekday: 'short',
  })
  const end = new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
    weekday: 'short',
  })
  /**
   * Strips abbreviation dots and the "de" connector from a formatted date.
   *
   * @param text - Formatted date text.
   */
  const clean = (text: string): string =>
    text.replace(/\./g, '').replace(' de ', ' ')
  return `${clean(day.format(new Date(`${from}T12:00:00Z`)))} – ${clean(end.format(new Date(`${to}T12:00:00Z`)))}`
}

/**
 * Formats a month key as a short Spanish label, e.g. "dic".
 *
 * @param month - Month key in YYYY-MM form.
 */
export function formatMonthShort(month: string): string {
  return new Intl.DateTimeFormat('es-MX', {
    month: 'short',
    timeZone: 'UTC',
  })
    .format(new Date(`${month}-01T12:00:00Z`))
    .replace('.', '')
}
