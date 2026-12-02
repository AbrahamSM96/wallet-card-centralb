import { ActionLink } from '@/components/atoms/action-link'
import { CopyLink } from '@/components/molecules/copy-link'

type PublicRegistrationShareCardProps = {
  enabled: boolean
  registrationUrl: string
  svg: string
}

/**
 * Presents the public registration URL and printable counter QR.
 *
 * @param props - Registration switch, URL, and server-rendered QR.
 * @param props.enabled - Whether public registration currently accepts forms.
 * @param props.registrationUrl - Absolute public registration URL.
 * @param props.svg - Trusted QR SVG generated on the server.
 */
export function PublicRegistrationShareCard({
  enabled,
  registrationUrl,
  svg,
}: PublicRegistrationShareCardProps): React.JSX.Element {
  const downloadUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
  return (
    <section className="rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-6">
      <h2 className="text-lg font-semibold">
        ¿Que el cliente se registre solo?
      </h2>
      {enabled ? (
        <div className="mt-4 grid gap-5 sm:grid-cols-[minmax(0,1fr)_180px] sm:items-center">
          <div className="min-w-0 space-y-4">
            <p className="text-sm text-cacao">
              Comparte este link por WhatsApp o muestra el QR en el mostrador.
            </p>
            <p className="rounded-lg bg-crema p-3 text-sm break-all">
              {registrationUrl}
            </p>
            <div className="flex flex-wrap gap-3">
              <CopyLink value={registrationUrl} />
              <a
                className="inline-flex min-h-10 items-center justify-center rounded-lg border border-cacao/30 bg-white px-4 py-2 text-sm font-medium text-chocolate hover:bg-crema"
                download="central-brownies-registro-qr.svg"
                href={downloadUrl}
              >
                Descargar QR
              </a>
            </div>
          </div>
          <figure
            aria-label="QR del registro público"
            className="mx-auto w-full max-w-44 rounded-xl border border-cacao/15 bg-white p-2 [&_svg]:h-auto [&_svg]:w-full"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        </div>
      ) : (
        <div className="mt-4 space-y-4">
          <p className="rounded-lg bg-amber-50 p-3 text-sm text-amber-900">
            El registro público está apagado. Actívalo antes de compartir el
            link.
          </p>
          <ActionLink href="/admin/configuracion" variant="secondary">
            Ir a Configuración
          </ActionLink>
        </div>
      )}
    </section>
  )
}
