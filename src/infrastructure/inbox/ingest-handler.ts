import {
  INGEST_MAX_BYTES,
  type IngestRequest,
  ingestRequestSchema,
  type IngestResult,
} from '@/domain/inbox/ingest'
import { authorizeBearer } from '@/infrastructure/bearer-auth'

type IngestHandlerDependencies = {
  analyze: () => Promise<unknown>
  ingest: (request: IngestRequest) => Promise<IngestResult>
  schedule: (task: () => Promise<void>) => Promise<void>
  secret: string | undefined
}

/**
 * Handles `POST /api/ingest/*`: Bearer auth, size and shape validation,
 * idempotent storage, then analysis scheduled after the response.
 *
 * @param request - Incoming request from a reader.
 * @param dependencies - Collaborators, replaceable in tests.
 * @param dependencies.analyze - Runs the AI analysis pass.
 * @param dependencies.ingest - Stores the validated batch.
 * @param dependencies.schedule - Registers post-response work.
 * @param dependencies.secret - Configured `INGEST_SECRET`.
 */
export async function handleIngestRequest(
  request: Request,
  { analyze, ingest, schedule, secret }: IngestHandlerDependencies
): Promise<Response> {
  const unauthorized = authorizeBearer(
    request.headers.get('authorization'),
    secret
  )
  if (unauthorized) return unauthorized

  const declared = Number(request.headers.get('content-length') ?? 0)
  if (declared > INGEST_MAX_BYTES) {
    return Response.json({ error: 'Payload too large' }, { status: 413 })
  }
  const raw = await request.text()
  if (new TextEncoder().encode(raw).length > INGEST_MAX_BYTES) {
    return Response.json({ error: 'Payload too large' }, { status: 413 })
  }

  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 })
  }
  const parsed = ingestRequestSchema.safeParse(json)
  if (!parsed.success) {
    // Only paths and codes are returned, never message content.
    return Response.json(
      {
        error: 'Invalid payload',
        issues: parsed.error.issues
          .slice(0, 10)
          .map((issue) => ({ code: issue.code, path: issue.path.join('.') })),
      },
      { status: 400 }
    )
  }

  const result = await ingest(parsed.data)
  if (parsed.data.analyze) {
    await schedule(async () => {
      await analyze()
    })
  }
  return Response.json(result)
}
