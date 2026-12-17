import { ActionLink } from '@/components/atoms/action-link'
import { CustomerSearch } from '@/components/molecules/customer-search'
import { PageHeader } from '@/components/molecules/page-header'
import { TabLink } from '@/components/molecules/tab-link'
import { CustomerTable } from '@/components/organisms/customer-table'
import type { CustomerSummary } from '@/infrastructure/db/admin-dashboard'

type CustomerListTemplateProps = {
  customers: CustomerSummary[]
  query: string
  tab: 'activos' | 'desactivados'
}

/**
 * Composes customer search, results, and creation entry point.
 *
 * @param props - Search query and results.
 * @param props.customers - Matching customers.
 * @param props.query - Current search query.
 * @param props.tab - Whether active or deactivated customers are listed.
 */
export function CustomerListTemplate({
  customers,
  query,
  tab,
}: CustomerListTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        action={
          <ActionLink href="/admin/clientes/nuevo">Nuevo cliente</ActionLink>
        }
        description="Busca por nombre, celular o código CB-XXXX."
        title="Clientes"
      />
      <nav aria-label="Vistas de clientes" className="flex gap-2">
        <TabLink current={tab === 'activos'} href="/admin/clientes">
          Activos
        </TabLink>
        <TabLink
          current={tab === 'desactivados'}
          href="/admin/clientes?estado=desactivados"
        >
          Desactivados
        </TabLink>
      </nav>
      <CustomerSearch
        defaultValue={query}
        estado={tab === 'desactivados' ? tab : undefined}
      />
      <CustomerTable customers={customers} />
    </div>
  )
}
