import Image from 'next/image'

type WalletStripImageProps = {
  stamps: number
  stampsPerReward: number
}

/**
 * Shows the same strip PNG the wallets download, stretched to the card width.
 *
 * @param props - Current loyalty progress.
 * @param props.stamps - Current stamp count.
 * @param props.stampsPerReward - Purchases needed for each reward.
 */
export function WalletStripImage({
  stamps,
  stampsPerReward,
}: WalletStripImageProps): React.JSX.Element {
  return (
    <Image
      alt={`Progreso: ${stamps} sellos`}
      className="block h-auto w-full"
      height={336}
      src={`/api/wallet/strip?stamps=${stamps}&perReward=${stampsPerReward}`}
      unoptimized
      width={1032}
    />
  )
}
