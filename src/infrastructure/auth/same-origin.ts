/**
 * Reports whether a state-changing request was sent by this application.
 *
 * Browsers always attach `Origin` to cross-site POSTs, so a missing or foreign
 * origin means the form was submitted from another site.
 *
 * @param request - Incoming request.
 * @param request.headers - Request headers containing `Origin`.
 * @param request.nextUrl - Parsed URL whose origin is this deployment.
 * @param request.nextUrl.origin - Origin serving the request.
 */
export function isSameOrigin(request: {
  headers: Headers
  nextUrl: { origin: string }
}): boolean {
  return request.headers.get('origin') === request.nextUrl.origin
}
