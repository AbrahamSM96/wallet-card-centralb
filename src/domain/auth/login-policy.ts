export type AuthEventKind =
  | 'login_success'
  | 'login_failure'
  | 'login_blocked'
  | 'logout'

export const LOGIN_FAILURE_WINDOW_MS = 15 * 60 * 1000
export const MAX_FAILURES_PER_ACCOUNT = 5
export const MAX_FAILURES_PER_IP = 20

export type RecentLoginFailures = {
  account: number
  ip: number
}

/**
 * Reports whether a login attempt must be refused before checking the password.
 *
 * Counting per account stops distributed guessing against one admin, while
 * counting per address stops one client spraying many accounts.
 *
 * @param failures - Failed attempts inside the current window.
 */
export function isLoginBlocked(failures: RecentLoginFailures): boolean {
  return (
    failures.account >= MAX_FAILURES_PER_ACCOUNT ||
    failures.ip >= MAX_FAILURES_PER_IP
  )
}
