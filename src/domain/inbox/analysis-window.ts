import { formatMessageLine } from './prompt'
import {
  ANALYSIS_MAX_MESSAGES,
  type InboxMessage,
  PREVIOUS_MESSAGES_LIMIT,
} from './types'

/** Messages shown to the model, both in chronological order. */
export type AnalysisWindow = {
  fresh: InboxMessage[]
  previous: InboxMessage[]
}

/**
 * Characters one message costs in the prompt (its line plus a newline).
 *
 * @param message - Message to measure.
 */
function lineCost(message: InboxMessage): number {
  return formatMessageLine(message).length + 1
}

/**
 * Shortens a message body so its rendered line fits the budget.
 *
 * @param message - Message that alone exceeds the budget.
 * @param budget - Characters available for its line.
 */
function truncateToBudget(message: InboxMessage, budget: number): InboxMessage {
  const overflow = lineCost(message) - budget
  if (overflow <= 0) return message
  const keep = Math.max(0, message.body.length - overflow - 1)
  return { ...message, body: `${message.body.slice(0, keep)}…` }
}

/**
 * Picks the newest messages that fit the character and count budgets.
 *
 * @param candidates - Messages, oldest first.
 * @param maxMessages - Maximum messages taken.
 * @param budget - Characters still available.
 * @param forceOne - Take the newest message even if it exceeds the budget,
 *   cutting its body to fit.
 */
function takeNewest(
  candidates: readonly InboxMessage[],
  maxMessages: number,
  budget: number,
  forceOne: boolean
): { chars: number; taken: InboxMessage[] } {
  const taken: InboxMessage[] = []
  let chars = 0
  for (const message of candidates.toReversed()) {
    if (taken.length >= maxMessages) break
    const cost = lineCost(message)
    const mustKeep = forceOne && taken.length === 0
    if (chars + cost > budget) {
      if (!mustKeep) break
      const cut = truncateToBudget(message, budget)
      taken.push(cut)
      chars += lineCost(cut)
      break
    }
    taken.push(message)
    chars += cost
  }
  return { chars, taken: taken.toReversed() }
}

/**
 * Trims a conversation to what the model sees: newest messages first until
 * the character budget or the message cap is reached, then restored to
 * chronological order. Messages after the resolved-draft cutoff ("fresh")
 * get the budget first; processed ones ("previous", at most 10) only use
 * what is left.
 *
 * @param messages - Messages, oldest first.
 * @param cutoff - `messagesThrough` of the latest resolved draft, if any.
 * @param budget - Maximum characters of rendered transcript lines.
 * @param maxMessages - Maximum messages across both groups.
 */
export function selectAnalysisWindow(
  messages: readonly InboxMessage[],
  cutoff: Date | null,
  budget: number,
  maxMessages: number = ANALYSIS_MAX_MESSAGES
): AnalysisWindow {
  const fresh = cutoff ? messages.filter((m) => m.sentAt > cutoff) : messages
  const previous = cutoff ? messages.filter((m) => m.sentAt <= cutoff) : []
  const freshPick = takeNewest(fresh, maxMessages, budget, true)
  const previousPick = takeNewest(
    previous,
    Math.min(PREVIOUS_MESSAGES_LIMIT, maxMessages - freshPick.taken.length),
    budget - freshPick.chars,
    false
  )
  return { fresh: freshPick.taken, previous: previousPick.taken }
}
