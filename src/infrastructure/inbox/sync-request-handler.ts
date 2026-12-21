import { type SyncFinish, syncFinishSchema } from '@/domain/inbox/sync-request'
import { authorizeBearer } from '@/infrastructure/bearer-auth'

type ClaimHandlerDependencies = {
  claim: (now: Date) => Promise<boolean>
  secret: string | undefined
}

type FinishHandlerDependencies = {
  finish: (at: Date, outcome: SyncFinish) => Promise<void>
  secret: string | undefined
}

/**
 * Handles `POST /api/ingest/whatsapp/claim`: the Mac reader asks whether
 * the panel requested a sync and takes it if so.
 *
 * @param request - Incoming request from the reader.
 * @param dependencies - Collaborators, replaceable in tests.
 * @param dependencies.claim - Claims the pending request atomically.
 * @param dependencies.secret - Configured `INGEST_SECRET`.
 */
export async function handleSyncClaim(
  request: Request,
  { claim, secret }: ClaimHandlerDependencies
): Promise<Response> {
  const unauthorized = authorizeBearer(
    request.headers.get('authorization'),
    secret
  )
  if (unauthorized) return unauthorized
  return Response.json({ claimed: await claim(new Date()) })
}

/**
 * Handles `POST /api/ingest/whatsapp/finish`: the Mac reader reports how a
 * claimed sync ended.
 *
 * @param request - Incoming request carrying `{ accepted, error }`.
 * @param dependencies - Collaborators, replaceable in tests.
 * @param dependencies.finish - Stores the outcome and clears the run.
 * @param dependencies.secret - Configured `INGEST_SECRET`.
 */
export async function handleSyncFinish(
  request: Request,
  { finish, secret }: FinishHandlerDependencies
): Promise<Response> {
  const unauthorized = authorizeBearer(
    request.headers.get('authorization'),
    secret
  )
  if (unauthorized) return unauthorized

  let json: unknown
  try {
    json = await request.json()
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const parsed = syncFinishSchema.safeParse(json)
  if (!parsed.success) {
    return Response.json({ error: 'Invalid payload' }, { status: 400 })
  }
  await finish(new Date(), parsed.data)
  return Response.json({ ok: true })
}
