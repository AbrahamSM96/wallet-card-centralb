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
