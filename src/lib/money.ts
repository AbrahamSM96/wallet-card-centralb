/**
 * Formats integer cents as Mexican pesos without hiding fractional values.
 *
 * @param cents - Amount in integer cents.
 */
export function formatPesos(cents: number): string {
  return `$${(cents / 100).toLocaleString('es-MX', {
    maximumFractionDigits: 2,
    minimumFractionDigits: cents % 100 === 0 ? 0 : 2,
  })}`
}
