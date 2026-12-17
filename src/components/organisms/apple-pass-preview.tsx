import { WalletStripImage } from '@/components/molecules/wallet-strip-image'
import type { ApplePassJson } from '@/infrastructure/wallet/apple/apple-pass-builder'
import Image from 'next/image'

type ApplePassPreviewProps = {
  pass: ApplePassJson
}

/**
 * Renders the production Apple builder output as a store-card preview.
 *
 * @param props - Built pass.json resource.
 * @param props.pass - Apple pass metadata.
 */
export function ApplePassPreview({
  pass,
}: ApplePassPreviewProps): React.JSX.Element {
  const stampsField = pass.storeCard.headerFields[0]
  const [stampsText, goalText] = stampsField?.value.split('/') ?? ['0', '8']
  return (
    <div className="space-y-4">
      <div
        className="overflow-hidden rounded-[16px] shadow-xl"
        style={{
          backgroundColor: pass.backgroundColor,
          color: pass.foregroundColor,
        }}
      >
        <div className="flex items-start justify-between gap-3 p-4">
          <div className="flex min-w-0 items-center gap-2">
            <Image
              alt="Logo de Central Brownies"
              className="size-[50px] shrink-0 object-contain"
              height={50}
              src="/brand/apple-logo-square.png"
              width={50}
            />
            <p className="truncate text-sm font-extrabold">{pass.logoText}</p>
          </div>
          <div className="shrink-0 text-right">
            <p
              className="text-[10px] font-bold tracking-wide"
              style={{ color: pass.labelColor }}
            >
              {stampsField?.label}
            </p>
            <p className="text-lg font-extrabold">{stampsField?.value}</p>
          </div>
        </div>

        <WalletStripImage
          stamps={Number(stampsText)}
          stampsPerReward={Math.max(1, Math.round(Number(goalText) / 2))}
        />

        <div className="space-y-5 p-4">
          <div className="grid grid-cols-2 gap-4">
            {pass.storeCard.secondaryFields.map((field) => (
              <div className="min-w-0" key={field.key}>
                <p
                  className="text-[10px] font-bold tracking-wide"
                  style={{ color: pass.labelColor }}
                >
                  {field.label}
                </p>
                <p className="truncate text-sm font-bold">{field.value}</p>
              </div>
            ))}
          </div>
          <div className="text-center">
            <div
              aria-label="Código QR de ejemplo"
              className="mx-auto size-20 rounded-md border-4 border-white bg-white"
              style={{
                backgroundImage:
                  'repeating-conic-gradient(#141110 0 25%, #fff 0 50%)',
                backgroundSize: '12px 12px',
              }}
            />
            <p className="mt-2 text-xs font-bold">
              {pass.barcodes[0]?.message}
            </p>
          </div>
        </div>
      </div>

      <div className="rounded-[20px] bg-noche p-4 text-white shadow-lg">
        <p className="text-xs font-bold text-caramelo-claro">
          Central Brownies · Cerca de la tienda
        </p>
        <p className="mt-1 text-sm">{pass.locations[0]?.relevantText}</p>
      </div>
    </div>
  )
}
