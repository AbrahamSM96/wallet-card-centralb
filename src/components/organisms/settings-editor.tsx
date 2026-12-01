'use client'

import { SettingsForm } from '@/components/organisms/settings-form'
import { WalletPreviewPanel } from '@/components/organisms/wallet-preview-panel'
import type { AdminSettings } from '@/infrastructure/db/admin-dashboard'
import { useState } from 'react'

import type { SettingsPreviewValues } from './wallet-preview-data'
import {
  type LivePreviewField,
  updateSettingsPreview,
} from './wallet-preview-data'

type SettingsEditorProps = {
  appUrl: string
  settings: AdminSettings
}

/**
 * Shares live form state between settings persistence and wallet previews.
 *
 * @param props - Public URL and persisted settings.
 * @param props.appUrl - Public application base URL.
 * @param props.settings - Persisted settings values.
 */
export function SettingsEditor({
  appUrl,
  settings,
}: SettingsEditorProps): React.JSX.Element {
  const [previewSettings, setPreviewSettings] =
    useState<SettingsPreviewValues>(settings)

  /**
   * Updates one preview value and retains the last valid stamp goal.
   *
   * @param field - Preview field name.
   * @param value - Raw form value.
   */
  function updatePreview(field: LivePreviewField, value: string): void {
    setPreviewSettings((current) =>
      updateSettingsPreview(current, field, value)
    )
  }

  return (
    <div className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1fr)_380px] lg:items-start">
      <SettingsForm onPreviewChange={updatePreview} settings={settings} />
      <WalletPreviewPanel appUrl={appUrl} settings={previewSettings} />
    </div>
  )
}
