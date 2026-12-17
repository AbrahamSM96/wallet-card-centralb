'use client'

import { Button } from '@/components/atoms/button'

type OrdersErrorProps = {
  error: unknown
  retry: () => void
}

/**
 * Keeps the admin shell visible when the orders segment fails to load and
 * offers a retry, instead of falling back to the generic error page.
 *
 * @param props - Thrown value and the segment retry callback.
 * @param props.error - Value thrown while rendering the segment.
 * @param props.retry - Re-fetches and re-renders the segment.
 */
export default function OrdersError({
  error,
  retry,
}: OrdersErrorProps): React.JSX.Element {
  const digest =
    error instanceof Error && 'digest' in error ? String(error.digest) : null

  return (
    <div
      className="rounded-[24px] border border-cacao/20 bg-white p-6 sm:p-8"
      role="alert"
    >
      <h2 className="text-lg font-semibold">No pudimos cargar los pedidos</h2>
      <p className="mt-1 max-w-prose text-sm text-cacao">
        Puede ser la conexión o la base de datos. Tus pedidos no se perdieron;
        intenta de nuevo en unos segundos.
      </p>
      {digest ? (
        <p className="mt-2 text-xs text-cacao tabular-nums">
          Código de error: {digest}
        </p>
      ) : null}
      <Button className="mt-4 min-h-11" onClick={retry} type="button">
        Intentar de nuevo
      </Button>
    </div>
  )
}
