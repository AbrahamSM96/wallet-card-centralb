import { WalletStripImage } from '@/components/molecules/wallet-strip-image'
import type {
  GoogleLoyaltyClass,
  GoogleLoyaltyObject,
} from '@/infrastructure/wallet/google/google-loyalty-object-builder'
import Image from 'next/image'

type GooglePassPreviewProps = {
  loyaltyClass: GoogleLoyaltyClass
  loyaltyObject: GoogleLoyaltyObject
}

/**
 * Renders the production Google builder output as a branded card preview.
 *
 * @param props - Google class and object resources.
 * @param props.loyaltyClass - Built LoyaltyClass.
 * @param props.loyaltyObject - Built LoyaltyObject.
 */
export function GooglePassPreview({
  loyaltyClass,
  loyaltyObject,
}: GooglePassPreviewProps): React.JSX.Element {
  return (
    <div className="space-y-3">
      <div
        className="overflow-hidden rounded-[28px] text-white shadow-xl"
        style={{ backgroundColor: loyaltyClass.hexBackgroundColor }}
      >
        <div className="space-y-5 p-5">
          <div className="flex items-center gap-3">
            <Image
              alt="Logo de Central Brownies"
              className="rounded-full"
              height={52}
              src="/brand/google-logo.png"
              width={52}
            />
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-caramelo-claro">
                {loyaltyClass.programName}
              </p>
              <p className="truncate text-xl font-extrabold">
                {loyaltyObject.accountName}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-[1fr_1fr_76px] items-end gap-3">
            <div>
              <p className="text-[11px] font-bold tracking-wide text-caramelo-claro uppercase">
                {loyaltyObject.loyaltyPoints.label}
              </p>
              <p className="mt-1 text-lg font-extrabold">
                {loyaltyObject.loyaltyPoints.balance.string}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-bold tracking-wide text-caramelo-claro uppercase">
                {loyaltyObject.secondaryLoyaltyPoints.label}
              </p>
              <p className="mt-1 text-lg font-extrabold">
                {loyaltyObject.secondaryLoyaltyPoints.balance.string}
              </p>
            </div>
            <div className="text-center">
              <div
                aria-label="Código QR de ejemplo"
                className="mx-auto size-16 rounded-md border-4 border-white bg-white"
                style={{
                  backgroundImage:
                    'repeating-conic-gradient(#141110 0 25%, #fff 0 50%)',
                  backgroundSize: '12px 12px',
                }}
              />
              <p className="mt-1 text-[10px] font-bold">
                {loyaltyObject.accountId}
              </p>
            </div>
          </div>
        </div>
        <WalletStripImage
          stamps={Number(
            loyaltyObject.loyaltyPoints.balance.string.split(' de ')[0]
          )}
          stampsPerReward={Math.max(
            1,
            Math.round(
              Number(
                loyaltyObject.loyaltyPoints.balance.string.split(' de ')[1]
              ) / 2
            )
          )}
        />
      </div>

      <div className="rounded-[20px] border border-cacao/20 bg-white p-4">
        <p className="text-xs font-extrabold tracking-wide text-cacao uppercase">
          Detalles del pase
        </p>
        <div className="mt-3 space-y-3">
          {loyaltyObject.textModulesData.map((module) => (
            <div key={module.id}>
              <p className="text-sm font-extrabold text-chocolate">
                {module.header}
              </p>
              <p className="text-sm text-cacao">{module.body}</p>
            </div>
          ))}
        </div>
      </div>
      <p className="text-xs text-cacao">
        Google muestra su propio aviso cerca de la tienda; el texto de cercanía
        solo aplica en Apple.
      </p>
    </div>
  )
}
