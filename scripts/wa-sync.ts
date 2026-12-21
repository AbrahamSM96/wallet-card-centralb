import { Database } from 'bun:sqlite'
import {
  copyFile,
  mkdir,
  mkdtemp,
  readFile,
  rm,
  writeFile,
} from 'node:fs/promises'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'

import {
  buildLidPhoneMap,
  buildPayload,
  chunkPayload,
  dateToAppleSeconds,
  type IngestPayload,
  summarizePayload,
  type WaMessageRow,
} from '@/domain/inbox/whatsapp-mac'
import { isIsoDate } from '@/domain/orders/iso-date'

const DEFAULT_DB_DIR = join(
  homedir(),
  'Library/Group Containers/group.net.whatsapp.WhatsApp.shared'
)
const CURSOR_DIR = join(homedir(), '.central-brownies')
const OVERLAP_MS = 10 * 60_000
const MAX_ATTEMPTS = 3

const args = process.argv.slice(2)
const dryRun = args.includes('--dry-run')
const ifRequested = args.includes('--if-requested')
const sinceIndex = args.indexOf('--since')
const since = sinceIndex === -1 ? undefined : args[sinceIndex + 1]
const unknownFlag = args.find(
  (argument, index) =>
    argument.startsWith('--') &&
    argument !== '--dry-run' &&
    argument !== '--if-requested' &&
    argument !== '--since' &&
    !(index === sinceIndex + 1)
)

let claimed = false
let newMessages = 0
let failure: string | null = null
try {
  if (unknownFlag) throw new Error(`Opción desconocida: ${unknownFlag}`)
  if (since !== undefined && !isIsoDate(since)) {
    throw new Error('Uso: --since YYYY-MM-DD')
  }
  if (ifRequested && dryRun) {
    throw new Error('--if-requested no se combina con --dry-run.')
  }
  // Without a request from the panel, exit quietly: launchd retries later.
  if (ifRequested) claimed = await claimRequest()
  if (!ifRequested || claimed) newMessages = await syncOnce()
} catch (error) {
  failure = error instanceof Error ? error.message : 'Error desconocido'
  process.stderr.write(`${failure}\n`)
  process.exitCode = 1
} finally {
  if (claimed) await reportFinish(newMessages, failure)
}

/**
 * Reads WhatsApp since the cursor and sends it, or prints counts on a dry run.
 *
 * @returns Messages the server accepted as new (0 on a dry run).
 */
async function syncOnce(): Promise<number> {
  const cursor = await readCursor()
  if (!cursor && !since) {
    throw new Error(
      'Primera corrida: indica --since YYYY-MM-DD (ej. --since 2026-09-01).'
    )
  }
  const from = cursor
    ? new Date(cursor.getTime() - OVERLAP_MS)
    : new Date(`${since}T00:00:00-06:00`)

  const dbDir = process.env.WA_DB_DIR || DEFAULT_DB_DIR
  const tempDir = await mkdtemp(join(tmpdir(), 'wa-sync-'))
  try {
    const rows = await readRows(dbDir, tempDir, from)
    const payload = buildPayload(rows.messages, rows.lidPhones)
    if (dryRun) {
      printSummary(payload, rows.messages.length)
      return 0
    }
    return await sendAll(payload)
  } finally {
    await rm(tempDir, { force: true, recursive: true })
  }
}

/**
 * Cursor file for the configured CRM, one per host, so syncing to local and
 * to production never share progress.
 */
function cursorPath(): string {
  let host = 'default'
  try {
    host = new URL(process.env.WA_SYNC_URL ?? '').host || host
  } catch {
    // Missing or invalid URL: dry runs still work with the default cursor.
  }
  return join(CURSOR_DIR, `wa-sync-${host.replaceAll(/[^\w.-]/g, '_')}.json`)
}

/** Reads the saved cursor, or null when there is none. */
async function readCursor(): Promise<Date | null> {
  try {
    const parsed = JSON.parse(await readFile(cursorPath(), 'utf8')) as {
      cursor?: string
    }
    const date = parsed.cursor ? new Date(parsed.cursor) : null
    return date && !Number.isNaN(date.getTime()) ? date : null
  } catch {
    return null
  }
}

/**
 * Persists the cursor after a batch was accepted by the server.
 *
 * @param latestSentAt - ISO timestamp returned by the server.
 */
async function writeCursor(latestSentAt: string): Promise<void> {
  await mkdir(CURSOR_DIR, { recursive: true })
  await writeFile(cursorPath(), JSON.stringify({ cursor: latestSentAt }))
}

/**
 * Copies the WhatsApp databases to a temp dir and reads them there. The
 * originals are never opened for writing.
 *
 * @param dbDir - WhatsApp shared container directory.
 * @param workDir - Temp directory receiving the copies.
 * @param from - Only messages after this instant are read.
 */
async function readRows(
  dbDir: string,
  workDir: string,
  from: Date
): Promise<{ lidPhones: Map<string, string>; messages: WaMessageRow[] }> {
  await copyDatabase(dbDir, workDir, 'ChatStorage.sqlite', true)
  const lidCopied = await copyDatabase(dbDir, workDir, 'LID.sqlite', false)

  const chat = openCopy(join(workDir, 'ChatStorage.sqlite'))
  try {
    const messages = chat
      .query<WaMessageRow, [number]>(
        `SELECT s.ZCONTACTJID AS contactJid,
                m.ZISFROMME AS isFromMe,
                m.ZMESSAGEDATE AS messageDate,
                m.ZMESSAGETYPE AS messageType,
                s.ZPARTNERNAME AS partnerName,
                s.ZSESSIONTYPE AS sessionType,
                m.ZSTANZAID AS stanzaId,
                m.ZTEXT AS text
           FROM ZWAMESSAGE m
           JOIN ZWACHATSESSION s ON s.Z_PK = m.ZCHATSESSION
          WHERE m.ZMESSAGEDATE > ?1 AND s.ZSESSIONTYPE = 0
          ORDER BY m.ZMESSAGEDATE ASC`
      )
      .all(dateToAppleSeconds(from))

    let lidPhones = new Map<string, string>()
    if (lidCopied) {
      const lid = openCopy(join(workDir, 'LID.sqlite'))
      try {
        lidPhones = buildLidPhoneMap(
          lid
            .query<{ identifier: string | null; phone: string | null }, []>(
              'SELECT ZIDENTIFIER AS identifier, ZPHONENUMBER AS phone FROM ZWAZACCOUNT'
            )
            .all()
        )
      } finally {
        lid.close()
      }
    }
    return { lidPhones, messages }
  } finally {
    chat.close()
  }
}

/**
 * Copies one SQLite file with its WAL and shared-memory companions.
 *
 * @param from - Source directory.
 * @param to - Destination directory.
 * @param name - Database file name.
 * @param required - Whether a missing file is an error.
 */
async function copyDatabase(
  from: string,
  to: string,
  name: string,
  required: boolean
): Promise<boolean> {
  try {
    await copyFile(join(from, name), join(to, name))
  } catch (error) {
    if (required) {
      throw new Error(
        `No pude leer ${name}. Revisa WA_DB_DIR y dale "Acceso total al disco" a bun.`,
        { cause: error }
      )
    }
    return false
  }
  for (const suffix of ['-wal', '-shm']) {
    await copyFile(join(from, name + suffix), join(to, name + suffix)).catch(
      () => undefined
    )
  }
  return true
}

/**
 * Opens a copied database read-only, falling back to the copy itself when
 * SQLite cannot open a WAL database read-only.
 *
 * @param path - Path of the copy.
 */
function openCopy(path: string): Database {
  try {
    const database = new Database(path, { readonly: true })
    database.query('SELECT count(*) FROM sqlite_master').get()
    return database
  } catch {
    return new Database(path)
  }
}

/**
 * Prints counts only: chats, messages by kind and the date range.
 *
 * @param payload - Mapped payload.
 * @param rawRows - Rows read before filtering.
 */
function printSummary(payload: IngestPayload, rawRows: number): void {
  const summary = summarizePayload(payload)
  const lines = [
    'Modo prueba (dry-run): no se envió nada.',
    `Filas leídas (chats 1 a 1): ${rawRows}`,
    `Chats: ${summary.chats} (con teléfono: ${summary.chatsWithPhone})`,
    `Mensajes a enviar: ${summary.messages}`,
    `  texto: ${summary.text}`,
    `  multimedia: ${summary.media}`,
    `  ignorados (sistema u otros): ${rawRows - summary.messages}`,
    `Rango de fechas: ${summary.firstSentAt ?? '-'} a ${summary.lastSentAt ?? '-'}`,
  ]
  process.stdout.write(`${lines.join('\n')}\n`)
}

/** CRM base URL and secret, required for anything that talks to the server. */
function serverConfig(): { secret: string; url: string } {
  const url = process.env.WA_SYNC_URL
  const secret = process.env.INGEST_SECRET
  if (!url || !secret) {
    throw new Error('Faltan WA_SYNC_URL o INGEST_SECRET en .env.local.')
  }
  return { secret, url: url.replace(/\/+$/, '') }
}

/** Claims a sync requested from the panel; false when none is pending. */
async function claimRequest(): Promise<boolean> {
  const { secret, url } = serverConfig()
  const response = await fetch(`${url}/api/ingest/whatsapp/claim`, {
    headers: { Authorization: `Bearer ${secret}` },
    method: 'POST',
  })
  if (!response.ok) {
    throw new Error(`El servidor respondió ${response.status} al reclamar.`)
  }
  const body = (await response.json()) as { claimed?: boolean }
  return body.claimed === true
}

/**
 * Tells the panel how the claimed sync ended. Failures are only logged: the
 * panel marks a run as stuck after a while anyway.
 *
 * @param accepted - Messages the server accepted as new.
 * @param error - Reader error, or null on success.
 */
async function reportFinish(
  accepted: number,
  error: string | null
): Promise<void> {
  try {
    const { secret, url } = serverConfig()
    const response = await fetch(`${url}/api/ingest/whatsapp/finish`, {
      body: JSON.stringify({
        accepted,
        error: error?.slice(0, 500) ?? null,
      }),
      headers: {
        Authorization: `Bearer ${secret}`,
        'Content-Type': 'application/json',
      },
      method: 'POST',
    })
    if (!response.ok) {
      process.stderr.write(
        `No pude reportar el fin de la sincronización (${response.status}).\n`
      )
    }
  } catch (finishError) {
    process.stderr.write(
      `No pude reportar el fin de la sincronización: ${finishError instanceof Error ? finishError.message : 'Error desconocido'}\n`
    )
  }
}

/**
 * Sends the payload in order, advancing the cursor only after each 2xx.
 *
 * @param payload - Mapped payload ordered by date.
 * @returns Messages the server accepted as new.
 */
async function sendAll(payload: IngestPayload): Promise<number> {
  const { secret, url } = serverConfig()
  const endpoint = `${url}/api/ingest/whatsapp`

  let accepted = 0
  let duplicates = 0
  const chunks = chunkPayload(payload)
  for (const [index, chunk] of chunks.entries()) {
    const result = await postWithRetry(endpoint, secret, {
      ...chunk,
      analyze: index === chunks.length - 1,
    })
    accepted += result.accepted
    duplicates += result.duplicates
    if (result.latestSentAt) await writeCursor(result.latestSentAt)
  }
  process.stdout.write(
    `Enviados ${payload.messages.length} mensajes en ${chunks.length} lotes: ${accepted} nuevos, ${duplicates} duplicados.\n`
  )
  return accepted
}

type IngestResponse = {
  accepted: number
  duplicates: number
  latestSentAt: string | null
}

/**
 * Posts one batch, retrying with backoff on failure.
 *
 * @param endpoint - Full ingest URL.
 * @param secret - Bearer token.
 * @param body - Batch to send.
 */
async function postWithRetry(
  endpoint: string,
  secret: string,
  body: IngestPayload
): Promise<IngestResponse> {
  let lastError: unknown
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(endpoint, {
        body: JSON.stringify(body),
        headers: {
          Authorization: `Bearer ${secret}`,
          'Content-Type': 'application/json',
        },
        method: 'POST',
      })
      if (response.ok) return (await response.json()) as IngestResponse
      lastError = new Error(`El servidor respondió ${response.status}.`)
    } catch (error) {
      lastError = error
    }
    if (attempt < MAX_ATTEMPTS) {
      await new Promise((resolve) => setTimeout(resolve, 2000 * 2 ** attempt))
    }
  }
  throw lastError instanceof Error ? lastError : new Error('Falló el envío.')
}
