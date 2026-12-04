export type OrderListSearchPatch = {
  canal?: string | null
  desde?: string | null
  estado?: string | null
  hasta?: string | null
  q?: string | null
  sellar?: string | null
}

/**
 * Builds the orders list query string after applying a partial change.
 *
 * Null or blank values remove the param. `estado=pending` is the default view,
 * so it is dropped from the URL to keep it short.
 *
 * @param current - Current URL search params.
 * @param patch - Params to set (string), clear (null or ''), or leave alone (undefined).
 */
export function buildOrderListQuery(
  current: URLSearchParams,
  patch: OrderListSearchPatch
): string {
  const next = new URLSearchParams(current.toString())
  for (const [key, value] of Object.entries(patch)) {
    if (value === undefined) continue
    if (value === null || value === '') next.delete(key)
    else next.set(key, value)
  }
  if (next.get('estado') === 'pending') next.delete('estado')
  return next.toString()
}
