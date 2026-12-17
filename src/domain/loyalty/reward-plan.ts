export type RewardLevel = 1 | 2

export type RewardProgress = {
  firstRewardRedeemed: boolean
  stampCount: number
  stampsPerReward: number
}

/**
 * Returns the purchases needed to complete both rows of the card.
 *
 * @param stampsPerReward - Purchases needed for each row's reward.
 */
export function cardGoal(stampsPerReward: number): number {
  return stampsPerReward * 2
}

/**
 * Returns the reward the next redemption must consume, in card order.
 *
 * The first reward never consumes stamps; the second one completes the card,
 * consumes both rows, and keeps any extra purchases for the next card.
 *
 * @param progress - Card stamp count, first-reward state, and row size.
 */
export function nextRedeemableReward(
  progress: RewardProgress
): RewardLevel | null {
  if (
    !progress.firstRewardRedeemed &&
    progress.stampCount >= progress.stampsPerReward
  ) {
    return 1
  }
  if (progress.stampCount >= cardGoal(progress.stampsPerReward)) return 2
  return null
}

/**
 * Counts purchases left until the next reward that is not unlocked yet.
 *
 * @param progress - Card stamp count, first-reward state, and row size.
 */
export function stampsUntilNextReward(progress: RewardProgress): number {
  const { stampCount, stampsPerReward } = progress
  if (stampCount < stampsPerReward) return stampsPerReward - stampCount
  return Math.max(0, cardGoal(stampsPerReward) - stampCount)
}
