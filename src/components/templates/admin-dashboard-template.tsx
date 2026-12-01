import { PageHeader } from '@/components/molecules/page-header'
import { AdminOverview } from '@/components/organisms/admin-overview'
import type { AdminCounts } from '@/infrastructure/db/admin-dashboard'

type AdminDashboardTemplateProps = {
  counts: AdminCounts
  walletQuotaResetDate?: string | null
}

/**
 * Composes the administrator landing page.
 *
 * @param props - Dashboard data.
 * @param props.counts - Current metrics.
 * @param props.walletQuotaResetDate - WalletWallet quota reset date, if hit.
 */
export function AdminDashboardTemplate({
  counts,
  walletQuotaResetDate,
}: AdminDashboardTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-7">
      <PageHeader
        description="Busca una tarjeta y agrega sellos desde el celular."
        eyebrow="Panel"
        title="Central Brownies"
      />
      {walletQuotaResetDate ? (
        <output className="block rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Se alcanzó el límite mensual de WalletWallet; las tarjetas de iPhone
          se actualizan el {walletQuotaResetDate}.
        </output>
      ) : null}
      <AdminOverview counts={counts} />
    </div>
  )
}
