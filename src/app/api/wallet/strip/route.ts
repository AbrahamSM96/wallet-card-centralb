import { stampStripSearchParamsSchema } from '@/domain/loyalty/stamp-strip-params'
import { createStampStripImage } from '@/infrastructure/wallet/stamp-strip-image'

export const runtime = 'nodejs'

/**
 * Returns an immutable wallet-sized loyalty stamp strip.
 *
 * @param request - Public strip image request.
 */
export function GET(request: Request): Response {
  const url = new URL(request.url)
  const parsed = stampStripSearchParamsSchema.safeParse({
    perReward: url.searchParams.get('perReward'),
    size: url.searchParams.get('size') ?? undefined,
    stamps: url.searchParams.get('stamps'),
  })
  if (!parsed.success) {
    return Response.json({ error: 'Invalid strip parameters' }, { status: 400 })
  }

  const [width, height] =
    parsed.data.size === 'walletwallet' ? [1080, 360] : [1032, 336]
  const response = createStampStripImage(
    parsed.data.stamps,
    parsed.data.perReward,
    width,
    height
  )
  response.headers.set('Cache-Control', 'public, max-age=31536000, immutable')
  return response
}
