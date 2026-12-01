'use client'

import { Checkbox } from '@/components/atoms/checkbox'
import { Input } from '@/components/atoms/input'
import { Label } from '@/components/atoms/label'
import {
  WalletPlatformSwitch,
  type WalletPreviewPlatform,
} from '@/components/molecules/wallet-platform-switch'
import { ApplePassPreview } from '@/components/organisms/apple-pass-preview'
import { GooglePassPreview } from '@/components/organisms/google-pass-preview'
import { type ChangeEvent, useMemo, useState } from 'react'

import {
  createWalletPreviewModels,
  type SettingsPreviewValues,
} from './wallet-preview-data'

type WalletPreviewPanelProps = {
  appUrl: string
  settings: SettingsPreviewValues
}

/**
 * Controls and renders live Google and Apple wallet previews.
 *
 * @param props - Application URL and live settings values.
 * @param props.appUrl - Public application base URL.
 * @param props.settings - Live settings form values.
 */
export function WalletPreviewPanel({
  appUrl,
  settings,
}: WalletPreviewPanelProps): React.JSX.Element {
  const [platform, setPlatform] = useState<WalletPreviewPlatform>('google')
  const [stamps, setStamps] = useState(Math.floor(settings.stampsRequired / 2))
  const [birthdayPromoActive, setBirthdayPromoActive] = useState(false)

  const displayedStamps = Math.min(stamps, settings.stampsRequired)

  const preview = useMemo(
    () =>
      createWalletPreviewModels(
        settings,
        { birthdayPromoActive, stamps: displayedStamps },
        appUrl
      ),
    [appUrl, birthdayPromoActive, displayedStamps, settings]
  )

  /**
   * Updates the sample stamp count.
   *
   * @param event - Range input change event.
   */
  function changeStamps(event: ChangeEvent<HTMLInputElement>): void {
    setStamps(Number(event.currentTarget.value))
  }

  /**
   * Toggles the birthday promotion sample.
   *
   * @param event - Checkbox change event.
   */
  function changeBirthday(event: ChangeEvent<HTMLInputElement>): void {
    setBirthdayPromoActive(event.currentTarget.checked)
  }

  return (
    <aside className="min-w-0 space-y-4 lg:sticky lg:top-6 lg:w-[380px] lg:self-start">
      <div className="rounded-[24px] border border-cacao/20 bg-white p-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-2xl text-chocolate">
              Vista previa
            </h2>
            <p className="text-xs text-cacao">No modifica la configuración.</p>
          </div>
        </div>
        <div className="mt-4 space-y-4">
          <WalletPlatformSwitch onChange={setPlatform} value={platform} />
          <div>
            <div className="flex items-center justify-between gap-3">
              <Label htmlFor="previewStamps">Sellos de ejemplo</Label>
              <span className="text-sm font-extrabold text-chocolate">
                {displayedStamps}/{settings.stampsRequired}
              </span>
            </div>
            <Input
              className="mt-2 h-6 cursor-pointer accent-caramelo"
              id="previewStamps"
              max={settings.stampsRequired}
              min={0}
              onChange={changeStamps}
              type="range"
              value={displayedStamps}
            />
          </div>
          <div className="flex items-center gap-3">
            <Checkbox
              checked={birthdayPromoActive}
              id="previewBirthday"
              onChange={changeBirthday}
            />
            <Label htmlFor="previewBirthday">Semana de cumpleaños</Label>
          </div>
        </div>
      </div>

      {platform === 'google' ? (
        <GooglePassPreview
          loyaltyClass={preview.googleClass}
          loyaltyObject={preview.googleObject}
        />
      ) : (
        <ApplePassPreview pass={preview.apple} />
      )}
    </aside>
  )
}
