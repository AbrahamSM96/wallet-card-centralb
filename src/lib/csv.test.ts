import { describe, expect, it } from 'vitest'

import { CsvParseError, parseCsv } from './csv'

describe('parseCsv', () => {
  it('parses headers, rows, and CRLF without adding a trailing row', () => {
    expect(parseCsv('id,name\r\na,Uno\r\nb,Dos\r\n')).toEqual([
      ['id', 'name'],
      ['a', 'Uno'],
      ['b', 'Dos'],
    ])
  })

  it('strips a UTF-8 BOM', () => {
    expect(parseCsv('\uFEFFid,name\na,Uno')).toEqual([
      ['id', 'name'],
      ['a', 'Uno'],
    ])
  })

  it('supports commas, escaped quotes, and newlines inside quotes', () => {
    expect(
      parseCsv('id,description\n1,"Hola, ""mundo""\nsegunda línea"')
    ).toEqual([
      ['id', 'description'],
      ['1', 'Hola, "mundo"\nsegunda línea'],
    ])
  })

  it('rejects unterminated quoted fields', () => {
    expect(() => parseCsv('id,name\n1,"sin cerrar')).toThrow(CsvParseError)
  })
})
