import { spawn } from 'node:child_process'
import { timingSafeEqual } from 'node:crypto'
import { createServer, type ServerResponse } from 'node:http'
import { join } from 'node:path'

/**
 * Tiny HTTP server for the Mac. The CRM calls `POST /sync` when someone
 * presses "Sincronizar WhatsApp"; the server starts one `wa-sync` run and
 * answers right away. It never polls: without a press there is no traffic.
 */

const DEFAULT_PORT = 4789

const port = Number(process.env.WA_SYNC_PORT || DEFAULT_PORT)
// The panel authenticates with WA_MAC_SECRET; INGEST_SECRET is only used by
// the wa-sync run to send messages to the CRM.
const secret = process.env.WA_MAC_SECRET
if (!secret || !process.env.INGEST_SECRET) {
  process.stderr.write('Faltan WA_MAC_SECRET o INGEST_SECRET en .env.local.\n')
  process.exit(1)
}

let running = false

// Listens on 127.0.0.1 only: reachable through the tunnel or this Mac, never
// the local network.
createServer((request, response) => {
  if (request.method !== 'POST' || request.url !== '/sync') {
    reply(response, 404, { error: 'Not found' })
  } else if (!isAuthorized(request.headers.authorization)) {
    reply(response, 401, { error: 'Unauthorized' })
  } else if (running) {
    reply(response, 409, { started: false })
  } else {
    startSync()
    reply(response, 202, { started: true })
  }
}).listen(port, '127.0.0.1', () => {
  process.stdout.write(
    `Esperando solicitudes en http://127.0.0.1:${port}/sync\n`
  )
})

/**
 * Sends a small JSON response.
 *
 * @param response - Node response.
 * @param status - HTTP status.
 * @param body - JSON body.
 */
function reply(response: ServerResponse, status: number, body: object): void {
  response.writeHead(status, { 'Content-Type': 'application/json' })
  response.end(JSON.stringify(body))
}

/**
 * Runs `wa-sync --if-requested` in the background. That run claims the
 * panel request, syncs, and reports the outcome to the CRM.
 */
function startSync(): void {
  running = true
  process.stdout.write(`${new Date().toISOString()} Sincronizando…\n`)
  const child = spawn(
    process.execPath,
    [join(import.meta.dirname, 'wa-sync.ts'), '--if-requested'],
    { stdio: 'inherit' }
  )
  child.on('exit', () => {
    running = false
  })
  child.on('error', (error) => {
    running = false
    process.stderr.write(`No pude iniciar wa-sync: ${error.message}\n`)
  })
}

/**
 * Constant-time Bearer check against `WA_MAC_SECRET`.
 *
 * @param authorization - Raw Authorization header.
 */
function isAuthorized(authorization: string | undefined): boolean {
  if (!authorization?.startsWith('Bearer ')) return false
  const supplied = Buffer.from(authorization.slice('Bearer '.length))
  const expected = Buffer.from(secret ?? '')
  return (
    supplied.length === expected.length && timingSafeEqual(supplied, expected)
  )
}
