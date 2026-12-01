import { AdminDashboardTemplate } from '@/components/templates/admin-dashboard-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  getAdminCounts,
  getWalletSyncNotice,
} from '@/infrastructure/db/admin-dashboard'

/** Renders the mobile-first administrator dashboard. */
export default async function AdminPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  const [counts, walletSyncNotice] = await Promise.all([
    getAdminCounts(),
    getWalletSyncNotice(),
  ])
  return (
    <AdminDashboardTemplate
      counts={counts}
      walletBasicModeActive={walletSyncNotice.basicModeActive}
      walletQuotaResetDate={walletSyncNotice.quotaResetDate}
    />
  )
}
