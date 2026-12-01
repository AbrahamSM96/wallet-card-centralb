import { AdminDashboardTemplate } from '@/components/templates/admin-dashboard-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getAdminCounts,
  getWalletQuotaResetDate,
} from '@/infrastructure/db/admin-dashboard'

/** Renders the mobile-first administrator dashboard. */
export default async function AdminPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const [counts, walletQuotaResetDate] = await Promise.all([
    getAdminCounts(),
    getWalletQuotaResetDate(),
  ])
  return (
    <AdminDashboardTemplate
      counts={counts}
      walletQuotaResetDate={walletQuotaResetDate}
    />
  )
}
