import { PageHeader } from '@/components/molecules/page-header'
import { QrScanner } from '@/components/organisms/qr-scanner'

/** Composes the protected camera and manual card lookup page. */
export function ScannerTemplate(): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Abre la ficha del cliente escaneando su tarjeta."
        eyebrow="Atención en tienda"
        title="Escanear tarjeta"
      />
      <QrScanner />
    </div>
  )
}
