import { ScannerTemplate } from '@/components/templates/scanner-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'

/** Renders the protected wallet QR scanner. */
export default async function ScannerPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  return <ScannerTemplate />
}
