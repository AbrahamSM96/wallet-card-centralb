import { StampStrip } from '@/components/brand/stamp-strip'

type StampStripPreviewProps = {
  stamps: number
  stampsPerReward: number
}

/**
 * Shows the same Satori-compatible strip component used by both wallets.
 *
 * @param props - Current loyalty progress.
 * @param props.stamps - Current stamp count.
 * @param props.stampsPerReward - Purchases needed for each reward.
 */
export function StampStripPreview({
  stamps,
  stampsPerReward,
}: StampStripPreviewProps): React.JSX.Element {
  return (
    <div className="mx-auto w-full max-w-[344px] overflow-hidden rounded-[20px] shadow-sm">
      <StampStrip
        height={112}
        stamps={stamps}
        stampsPerReward={stampsPerReward}
        width={344}
      />
    </div>
  )
}
