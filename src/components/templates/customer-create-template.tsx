import { PageHeader } from '@/components/molecules/page-header'
import { CustomerRegistrationForm } from '@/components/organisms/customer-registration-form'
import { PublicRegistrationShareCard } from '@/components/organisms/public-registration-share-card'

type CustomerCreateTemplateProps = {
  publicRegistrationEnabled: boolean
  publicRegistrationQrSvg: string
  publicRegistrationUrl: string
}

/**
 * Composes administrator and self-service customer registration.
 *
 * @param props - Public registration sharing values.
 * @param props.publicRegistrationEnabled - Current public switch value.
 * @param props.publicRegistrationQrSvg - Server-generated registration QR.
 * @param props.publicRegistrationUrl - Absolute public registration URL.
 */
export function CustomerCreateTemplate({
  publicRegistrationEnabled,
  publicRegistrationQrSvg,
  publicRegistrationUrl,
}: CustomerCreateTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Crea al cliente, su tarjeta y el link de reclamo en un solo paso."
        title="Nuevo cliente"
      />
      <PublicRegistrationShareCard
        enabled={publicRegistrationEnabled}
        registrationUrl={publicRegistrationUrl}
        svg={publicRegistrationQrSvg}
      />
      <CustomerRegistrationForm />
    </div>
  )
}
