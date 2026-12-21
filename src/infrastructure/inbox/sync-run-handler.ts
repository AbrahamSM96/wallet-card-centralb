import { type SyncFinish, syncFinishSchema } from '@/domain/inbox/sync-run'
import { authorizeBearer } from '@/infrastructure/bearer-auth'

type FinishHandlerDependencies = {
  record: (at: Date, outcome: SyncFinish) => Promise<void>
  secret: string | undefined
}

/**
 * Handles `POST /api/ingest/whatsapp/finish`: the Mac reader reports how a
 * run ended, so the panel knows when the next one is due.
 *
 * @param request - Incoming request carrying `{ accepted, error }`.
 * @param dependencies - Collaborators, replaceable in tests.
 * @param dependencies.record - Stores the run outcome.
 * @param dependencies.secret - Configured `INGEST_SECRET`.
 */
export async function handleSyncFinish(
  request: Request,
  { record, secret }: FinishHandlerDependencies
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
  await record(new Date(), parsed.data)
  return Response.json({ ok: true })
}
