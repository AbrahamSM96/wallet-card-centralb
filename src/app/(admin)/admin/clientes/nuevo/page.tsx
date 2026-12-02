import { CustomerCreateTemplate } from '@/components/templates/customer-create-template'
import { env } from '@/config/env'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import { getAdminSettings } from '@/infrastructure/db/admin-dashboard'
import QRCode from 'qrcode'

/** Renders the customer registration workflow. */
export default async function NewCustomerPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const settings = await getAdminSettings()
  const registrationUrl = `${env.APP_URL.replace(/\/$/, '')}/registro`
  const qrSvg = await QRCode.toString(registrationUrl, {
    margin: 1,
    type: 'svg',
    width: 320,
  })
  return (
    <CustomerCreateTemplate
      publicRegistrationEnabled={settings?.publicRegistrationEnabled ?? false}
      publicRegistrationQrSvg={qrSvg}
      publicRegistrationUrl={registrationUrl}
    />
  )
}
