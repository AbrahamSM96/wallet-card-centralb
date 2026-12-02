import { PublicShell } from '@/components/templates/public-shell'

/** Shows the safe public-registration disabled state. */
export function PublicRegistrationUnavailableTemplate(): React.JSX.Element {
  return (
    <PublicShell>
      <section className="rounded-[24px] border border-cacao/20 bg-white p-7 text-center shadow-sm">
        <h1 className="text-2xl font-semibold">Registro no disponible</h1>
        <p className="mt-3 text-cacao">
          El registro no está disponible por ahora. Pídela en la tienda.
        </p>
      </section>
    </PublicShell>
  )
}
