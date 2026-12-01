import { PageHeader } from '@/components/molecules/page-header'
import { SettingsEditor } from '@/components/organisms/settings-editor'
import type { AdminSettings } from '@/infrastructure/db/admin-dashboard'

type SettingsTemplateProps = {
  appUrl: string
  settings: AdminSettings
}

/**
 * Composes editable loyalty and store settings.
 *
 * @param props - Persisted settings.
 * @param props.appUrl - Public application base URL for builder previews.
 * @param props.settings - Settings values.
 */
export function SettingsTemplate({
  appUrl,
  settings,
}: SettingsTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Actualiza meta, textos promocionales y ubicación de la tienda."
        title="Configuración"
      />
      <SettingsEditor appUrl={appUrl} settings={settings} />
    </div>
  )
}
