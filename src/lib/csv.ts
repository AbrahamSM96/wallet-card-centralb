/**
 * Parses RFC 4180-style CSV text without external dependencies.
 *
 * Supports a UTF-8 BOM, CRLF line endings, quoted commas, escaped double
 * quotes, and newlines inside quoted fields.
 *
 * @param input - Raw CSV file contents.
 */
export function parseCsv(input: string): string[][] {
  const text = input.startsWith('\uFEFF') ? input.slice(1) : input
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let inQuotes = false

  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]

    if (inQuotes) {
      if (character === '"' && text[index + 1] === '"') {
        field += '"'
        index += 1
      } else if (character === '"') {
        inQuotes = false
      } else {
        field += character
      }
      continue
    }

    if (character === '"') {
      inQuotes = true
    } else if (character === ',') {
      row.push(field)
      field = ''
    } else if (character === '\n' || character === '\r') {
      if (character === '\r' && text[index + 1] === '\n') index += 1
      row.push(field)
      rows.push(row)
      field = ''
      row = []
    } else {
      field += character
    }
  }

  if (inQuotes) throw new CsvParseError('El CSV tiene comillas sin cerrar.')

  if (field !== '' || row.length > 0) {
    row.push(field)
    rows.push(row)
  }

  return rows
}

/**
 * Signals malformed CSV input.
 */
export class CsvParseError extends Error {
  /**
   * Creates a CSV parse error with a user-facing message.
   *
   * @param message - Human-readable parsing failure.
   */
  constructor(message: string) {
    super(message)
    this.name = 'CsvParseError'
  }
}
