import { env } from '@/config/env'
import {
  PRODUCTS_CACHE_TAG,
  toPublicProductsPayload,
  type PublicProductsPayload,
} from '@/domain/catalog/product'
import { listProducts } from '@/infrastructure/db/products'
import { unstable_cache } from 'next/cache'

export const runtime = 'nodejs'

const CACHE_CONTROL = 'public, s-maxage=300, stale-while-revalidate=86400'

const getCachedPublicProducts = unstable_cache(
  async (): Promise<PublicProductsPayload> =>
    toPublicProductsPayload(await listProducts()),
  ['public-products'],
  {
    revalidate: 300,
    tags: [PRODUCTS_CACHE_TAG],
  }
)

/**
 * Returns the active catalog for the public menu.
 *
 * @param request - Public read-only catalog request.
 */
export async function GET(request: Request): Promise<Response> {
  const products = await getCachedPublicProducts()
  return Response.json(products, {
    headers: {
      ...corsHeaders(request.headers.get('origin')),
      'Cache-Control': CACHE_CONTROL,
      Vary: 'Origin',
    },
  })
}

/**
 * Answers a CORS preflight for the catalog endpoint.
 *
 * @param request - Browser preflight request.
 */
export function OPTIONS(request: Request): Response {
  return new Response(null, {
    headers: {
      ...corsHeaders(request.headers.get('origin')),
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Allow-Methods': 'GET, OPTIONS',
      'Access-Control-Max-Age': '86400',
      Vary: 'Origin',
    },
    status: 204,
  })
}

/**
 * Builds CORS headers only for origins explicitly allowed by configuration.
 *
 * @param origin - Request Origin header, when present.
 */
function corsHeaders(origin: string | null): Record<string, string> {
  if (!origin || !env.PUBLIC_API_ALLOWED_ORIGINS.includes(origin)) return {}
  return { 'Access-Control-Allow-Origin': origin }
}
