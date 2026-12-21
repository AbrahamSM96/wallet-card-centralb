import { Notice } from '@/components/molecules/notice'
import type { CalendarSyncStatus } from '@/domain/orders/views'
import { formatMexicoTime } from '@/lib/inbox-format'
import { formatMexicoDate } from '@/lib/order-dates'

import { CalendarSyncButton } from './calendar-sync-button'

type CalendarSyncStatusProps = {
  status: CalendarSyncStatus
}

/**
 * Shows the Google Calendar sync state and the "Sincronizar todo" button.
 *
 * @param props - Sync status read from the database.
 * @param props.status - Sync status and pending count.
 */
export function CalendarSyncStatusPanel({
  status,
}: CalendarSyncStatusProps): React.JSX.Element {
  if (!status.enabled) {
    return (
      <Notice tone="info">
        <p className="font-semibold">
          Google Calendar: sincronización apagada.
        </p>
        <p className="mt-1 text-cacao">
          Configura GOOGLE_CALENDAR_ID para enviar los pedidos confirmados a tu
          calendario.
        </p>
      </Notice>
    )
  }

  const lastSync = status.lastSyncAt
    ? `Última sincronización: ${formatMexicoDate(status.lastSyncAt)}, ${formatMexicoTime(status.lastSyncAt)}.`
    : 'Todavía no se ha sincronizado nada.'
  return (
    <div className="space-y-3">
      <Notice tone={status.lastError ? 'warning' : 'info'}>
        <p className="font-semibold">Google Calendar: sincronización activa.</p>
        <p className="mt-1 text-cacao">{lastSync}</p>
        {status.pendingCount > 0 ? (
          <p className="mt-1 text-cacao">
            Pedidos pendientes de sincronizar: {status.pendingCount}.
          </p>
        ) : null}
        {status.lastError ? (
          <p className="mt-1 font-semibold">Último error: {status.lastError}</p>
        ) : null}
      </Notice>
      <CalendarSyncButton />
    </div>
  )
}
