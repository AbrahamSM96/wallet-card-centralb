import { cn } from '@/lib/utils'

export type WalletPreviewPlatform = 'apple' | 'google'

type WalletPlatformSwitchProps = {
  onChange: (platform: WalletPreviewPlatform) => void
  value: WalletPreviewPlatform
}

/**
 * Selects the wallet preview using an accessible segmented control.
 *
 * @param props - Current platform and change callback.
 * @param props.onChange - Platform selection callback.
 * @param props.value - Selected platform.
 */
export function WalletPlatformSwitch({
  onChange,
  value,
}: WalletPlatformSwitchProps): React.JSX.Element {
  /** Selects Google Wallet. */
  function selectGoogle(): void {
    onChange('google')
  }

  /** Selects Apple Wallet. */
  function selectApple(): void {
    onChange('apple')
  }

  const optionClass =
    'min-h-9 flex-1 rounded-full px-3 text-sm font-bold transition-colors'
  return (
    <div
      aria-label="Plataforma de vista previa"
      className="flex rounded-full bg-crema p-1"
    >
      <button
        aria-pressed={value === 'google'}
        className={cn(
          optionClass,
          value === 'google' ? 'bg-noche text-white' : 'text-cacao'
        )}
        onClick={selectGoogle}
        type="button"
      >
        Google
      </button>
      <button
        aria-pressed={value === 'apple'}
        className={cn(
          optionClass,
          value === 'apple' ? 'bg-noche text-white' : 'text-cacao'
        )}
        onClick={selectApple}
        type="button"
      >
        Apple
      </button>
    </div>
  )
}
