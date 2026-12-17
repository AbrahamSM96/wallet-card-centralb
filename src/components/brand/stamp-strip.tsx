import { StampDot, type StampPrize } from '@/components/brand/stamp-dot'

export type StampStripProps = {
  height: number
  stamps: number
  stampsPerReward: number
  width: number
}

type StripSlot = {
  filled: boolean
  key: string
  position: number
  prize: StampPrize | null
}

/**
 * Renders the deterministic loyalty strip for Satori and the web preview.
 *
 * Each row holds the purchases for one reward followed by its prize slot.
 *
 * @param props - Stamp state and target dimensions.
 * @param props.height - Target image height.
 * @param props.stamps - Current stamp count.
 * @param props.stampsPerReward - Purchases needed for each row's reward.
 * @param props.width - Target image width.
 */
export function StampStrip({
  height,
  stamps,
  stampsPerReward,
  width,
}: StampStripProps): React.JSX.Element {
  const columns = stampsPerReward + 1
  const rows = [0, 1].map((row) => buildRowSlots(row, stamps, stampsPerReward))
  const scale = height / 336
  const gap = 36 * scale
  const availableWidth = width - 140 * scale - gap * (columns - 1)
  const stampSize = Math.min(88 * scale, availableWidth / columns)
  const cornerPoints = [
    [24, 25, 8],
    [52, 46, 5],
    [80, 18, 4],
    [950, 28, 8],
    [985, 58, 5],
    [920, 315, 7],
    [42, 304, 6],
  ]

  return (
    <div
      style={{
        alignItems: 'center',
        background: '#F6EBDD',
        display: 'flex',
        flexDirection: 'column',
        height,
        justifyContent: 'center',
        overflow: 'hidden',
        position: 'relative',
        width,
      }}
    >
      <div
        style={{
          bottom: 0,
          display: 'flex',
          left: 0,
          position: 'absolute',
          right: 0,
          top: 0,
        }}
      >
        {cornerPoints.map(([left, top, size]) => (
          <div
            key={`${left}-${top}`}
            style={{
              background: 'rgba(20,17,16,.12)',
              borderRadius: 999,
              height: size * scale,
              left: left * scale,
              position: 'absolute',
              top: top * scale,
              width: size * scale,
            }}
          />
        ))}
      </div>
      <div
        style={{
          alignItems: 'center',
          display: 'flex',
          flexDirection: 'column',
          gap: 22 * scale,
          justifyContent: 'center',
          position: 'relative',
        }}
      >
        {rows.map((row) => (
          <div
            key={row[0]?.key ?? 'row'}
            style={{
              display: 'flex',
              gap,
              justifyContent: 'center',
            }}
          >
            {row.map((slot) => (
              <StampDot
                filled={slot.filled}
                key={slot.key}
                position={slot.position}
                prize={slot.prize}
                scale={scale}
                size={stampSize}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  )
}

/**
 * Lists one row's purchase slots followed by the prize slot they unlock.
 *
 * The first row ends in the discount reward and the second in the gift.
 *
 * @param row - Zero-based row index.
 * @param stamps - Current stamp count.
 * @param stampsPerReward - Purchases needed for each row's reward.
 */
function buildRowSlots(
  row: number,
  stamps: number,
  stampsPerReward: number
): StripSlot[] {
  const offset = row * stampsPerReward
  const purchases = Array.from({ length: stampsPerReward }, (_, index) => {
    const position = offset + index + 1
    return {
      filled: stamps >= position,
      key: `stamp-${position}`,
      position,
      prize: null,
    }
  })
  return [
    ...purchases,
    {
      filled: stamps >= offset + stampsPerReward,
      key: `prize-${row + 1}`,
      position: 0,
      prize: row === 0 ? 'discount' : 'gift',
    },
  ]
}
