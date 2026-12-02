const PUBLIC_CODE_ALPHABET = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'
const PUBLIC_CODE_SUFFIX_LENGTH = 4
const publicCodePattern = new RegExp(
  `^CB-([${PUBLIC_CODE_ALPHABET}]{${PUBLIC_CODE_SUFFIX_LENGTH}})$`
)

/**
 * Normalizes human-entered card codes to the canonical `CB-XXXX` format.
 *
 * @param raw - QR payload or manual input.
 */
export function normalizePublicCode(raw: string): string | null {
  const compact = raw.trim().toUpperCase().replaceAll(/\s/g, '')
  const withSeparator = compact.startsWith('CB-')
    ? compact
    : compact.startsWith('CB')
      ? `CB-${compact.slice(2)}`
      : compact
  const match = publicCodePattern.exec(withSeparator)
  return match ? `CB-${match[1]}` : null
}

export { PUBLIC_CODE_ALPHABET, PUBLIC_CODE_SUFFIX_LENGTH }
