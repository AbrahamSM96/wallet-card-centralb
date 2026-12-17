import { ActionLink } from '@/components/atoms/action-link'
import { Badge } from '@/components/atoms/badge'
import { CardStateBadge } from '@/components/molecules/card-state-badge'
import {
  CUSTOMER_SEARCH_LIMIT,
  type CustomerListState,
  type CustomerSummary,
} from '@/infrastructure/db/admin-dashboard'
import { formatMexicanPhone } from '@/lib/claim-delivery'

type CustomerTableProps = {
  customers: CustomerSummary[]
  query: string
  tab: CustomerListState
}

const TAB_PATHS: Record<CustomerListState, string> = {
  activos: '/admin/clientes',
  borradores: '/admin/clientes?estado=borradores',
  desactivados: '/admin/clientes?estado=desactivados',
}

// Shared by the header and each row so the columns line up.
const ROW_COLUMNS = 'md:grid-cols-[minmax(0,1fr)_180px_90px_auto]'

const EMPTY_TAB_COPY: Record<CustomerListState, string> = {
  activos: 'Todavía no hay clientes registrados.',
  borradores:
    'No hay borradores. Se crea uno cuando registras un pedido para alguien que aún no tiene tarjeta.',
  desactivados: 'No hay clientes desactivados.',
}

/**
 * Renders customer search results as touch-friendly cards.
 *
 * @param props - Search results and the view they came from.
 * @param props.customers - Matching customer summaries.
 * @param props.query - Search text, empty when browsing.
 * @param props.tab - Active, draft, or deactivated view.
 */
export function CustomerTable({
  customers,
  query,
  tab,
}: CustomerTableProps): React.JSX.Element {
  if (customers.length === 0) {
    return (
      <div className="rounded-[20px] border border-dashed border-cacao/30 bg-white p-8 text-center">
        {query ? (
          <>
            <p className="font-semibold break-words">
              No encontramos clientes con “{query}”
            </p>
            <p className="mt-1 text-sm text-cacao">
              Revisa el teléfono o busca por el código CB-XXXX de su tarjeta.
            </p>
            <ActionLink
              className="mt-4"
              href={TAB_PATHS[tab]}
              variant="secondary"
            >
              Limpiar búsqueda
            </ActionLink>
          </>
        ) : (
          <>
            <p className="font-semibold">{EMPTY_TAB_COPY[tab]}</p>
            {tab === 'activos' ? (
              <ActionLink className="mt-4" href="/admin/clientes/nuevo">
                Registrar cliente
              </ActionLink>
            ) : null}
          </>
        )}
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <p className="text-sm text-cacao">
        <span className="font-semibold text-chocolate tabular-nums">
          {customers.length}
        </span>{' '}
        {customers.length === 1 ? 'cliente' : 'clientes'}
        {customers.length >= CUSTOMER_SEARCH_LIMIT
          ? ` (se muestran los primeros ${CUSTOMER_SEARCH_LIMIT} por nombre; busca para encontrar a alguien más)`
          : ''}
      </p>
      {/* Cards on phones; one table-like row per customer from md up,
          matching the orders list. */}
      <div className="md:overflow-hidden md:rounded-[24px] md:border md:border-cacao/15 md:bg-white">
        <div
          aria-hidden="true"
          className={`hidden border-b border-cacao/10 bg-crema/50 px-4 py-3 text-xs font-semibold tracking-wide text-cacao uppercase md:grid md:items-center md:gap-4 ${ROW_COLUMNS}`}
        >
          <span>Cliente</span>
          <span>Tarjeta</span>
          <span>Sellos</span>
          <span />
        </div>
        <div className="space-y-3 md:space-y-0">
          {customers.map((customer) => (
            <article
              className={`grid grid-cols-[minmax(0,1fr)_auto] items-start gap-x-3 gap-y-4 rounded-[20px] border border-cacao/20 bg-white p-4 md:items-center md:gap-4 md:rounded-none md:border-x-0 md:border-t-0 md:border-b md:border-cacao/10 md:py-3 md:last:border-b-0 ${ROW_COLUMNS}`}
              key={customer.id}
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h2 className="truncate font-semibold">{customer.name}</h2>
                  {customer.registrationSource === 'public' ? (
                    <Badge tone="amber">Registro por link</Badge>
                  ) : null}
                  {customer.registrationSource === 'referral' ? (
                    <Badge tone="stone">Referido</Badge>
                  ) : null}
                  {customer.isDraft ? (
                    <Badge tone="amber">Borrador</Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-cacao tabular-nums">
                  {formatMexicanPhone(customer.phone)}
                </p>
              </div>
              <div className="justify-self-end md:justify-self-start">
                <CardStateBadge
                  publicCode={customer.publicCode}
                  status={customer.status}
                />
              </div>
              <p className="self-center text-sm font-medium tabular-nums">
                {customer.stampCount} sellos
              </p>
              <ActionLink
                ariaLabel={`Ver y sellar a ${customer.name}`}
                className="justify-self-end"
                href={`/admin/clientes/${customer.id}`}
              >
                Ver y sellar
              </ActionLink>
            </article>
          ))}
        </div>
      </div>
    </div>
  )
}
