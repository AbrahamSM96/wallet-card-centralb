import type { AnalysisCandidate } from './repositories'
import {
  ANALYSIS_BACKOFF_MINUTES,
  ANALYSIS_MAX_AGE_DAYS,
  ANALYSIS_MAX_FAILURES,
  CONVERSATION_CALM_MINUTES,
} from './types'

const MINUTE_MS = 60_000
const DAY_MS = 86_400_000

/**
 * Tells whether a conversation should be analyzed now.
 *
 * Requested conversations always qualify. Otherwise it needs messages the
 * model has not seen, a last message at least 15 minutes old (the chat
 * "calmed down") and not older than the automatic-analysis age limit.
 *
 * @param candidate - Conversation analysis state.
 * @param now - Current instant.
 * @param options - Policy overrides.
 * @param options.ignoreCalm - Skips the 15-minute calm rule (bulk queueing).
 */
export function isDueForAnalysis(
  candidate: AnalysisCandidate,
  now: Date,
  { ignoreCalm = false }: { ignoreCalm?: boolean } = {}
): boolean {
  if (candidate.analysisRequestedAt) return true
  const last = candidate.lastMessageAt
  if (!last) return false
  if (isInFailureBackoff(candidate, last, now)) return false
  if (candidate.analyzedThroughAt && last <= candidate.analyzedThroughAt) {
    return false
  }
  const age = now.getTime() - last.getTime()
  return (
    (ignoreCalm || age >= CONVERSATION_CALM_MINUTES * MINUTE_MS) &&
    age <= ANALYSIS_MAX_AGE_DAYS * DAY_MS
  )
}

/**
 * Tells whether past AI failures keep a conversation out of this run.
 *
 * Backoff is 15 minutes doubled per failure; after three failures the
 * conversation waits for new messages after the last failure.
 *
 * @param candidate - Conversation analysis state.
 * @param last - Time of the newest message.
 * @param now - Current instant.
 */
function isInFailureBackoff(
  candidate: AnalysisCandidate,
  last: Date,
  now: Date
): boolean {
  const failedAt = candidate.analysisFailedAt
  if (candidate.analysisFailures <= 0 || !failedAt) return false
  if (candidate.analysisFailures >= ANALYSIS_MAX_FAILURES) {
    return last <= failedAt
  }
  const wait =
    ANALYSIS_BACKOFF_MINUTES * MINUTE_MS * 2 ** (candidate.analysisFailures - 1)
  return now.getTime() < failedAt.getTime() + wait
}

/**
 * Picks the conversations to analyze in this run: requested ones first
 * (oldest request first), then the most recently active.
 *
 * @param candidates - Conversations returned by the store.
 * @param now - Current instant.
 * @param limit - Maximum conversations returned.
 */
export function selectDueConversations(
  candidates: readonly AnalysisCandidate[],
  now: Date,
  limit: number
): AnalysisCandidate[] {
  return candidates
    .filter((candidate) => isDueForAnalysis(candidate, now))
    .toSorted((a, b) => {
      if (a.analysisRequestedAt && b.analysisRequestedAt) {
        return a.analysisRequestedAt.getTime() - b.analysisRequestedAt.getTime()
      }
      if (a.analysisRequestedAt) return -1
      if (b.analysisRequestedAt) return 1
      return (
        (b.lastMessageAt?.getTime() ?? 0) - (a.lastMessageAt?.getTime() ?? 0)
      )
    })
    .slice(0, limit)
}

/**
 * Picks every conversation with messages the model has not seen, ignoring
 * the calm rule, for the inbox-wide "Analizar pendientes" button. Already
 * requested ones are left out: they are queued.
 *
 * @param candidates - Conversations returned by the store.
 * @param now - Current instant.
 */
export function selectPendingForQueue(
  candidates: readonly AnalysisCandidate[],
  now: Date
): AnalysisCandidate[] {
  return candidates.filter(
    (candidate) =>
      !candidate.analysisRequestedAt &&
      isDueForAnalysis(candidate, now, { ignoreCalm: true })
  )
}
