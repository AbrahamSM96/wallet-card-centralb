const MATCH_DIGITS = 10

/**
 * Reduces a phone to its last ten digits so "+52 771 123 4567" matches
 * "7711234567". Returns null when there are too few digits to match safely.
 *
 * @param phone - Phone as typed by an administrator.
 */
export function phoneMatchKey(phone: string | null): string | null {
  const digits = (phone ?? '').replaceAll(/\D/g, '')
  return digits.length >= MATCH_DIGITS ? digits.slice(-MATCH_DIGITS) : null
}
