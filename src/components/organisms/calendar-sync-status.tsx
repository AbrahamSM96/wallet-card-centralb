import { Notice } from '@/components/molecules/notice'
import type { CalendarSyncStatus } from '@/domain/orders/views'
import { formatMexicoTime } from '@/lib/inbox-format'
import { formatMexicoDate } from '@/lib/order-dates'

import { CalendarSyncButton } from './calendar-sync-button'

type CalendarSyncStatusProps = {
  status: CalendarSyncStatus
}

/**
 * Turns a raw Google Calendar error into a sentence the owner can act on.
 *
 * The raw text stays in the database for whoever maintains the system.
 *
 * @param error - Last error recorded by the sync.
 */
function describeSyncError(error: string): string {
  if (/\b(401|403)\b|permission|forbidden|unauthori[sz]ed/i.test(error)) {
    return 'Google rechazó el acceso al calendario. Revisa que el calendario siga compartido con la cuenta del sistema.'
  }
  if (/\b404\b|not ?found/i.test(error)) {
    return 'No se encontró el calendario en Google. Puede que se haya borrado o cambiado.'
  }
  if (/\b(429|5\d\d)\b|timeout|ETIMEDOUT|ECONN|fetch failed/i.test(error)) {
    return 'Google no respondió a tiempo. Intenta "Sincronizar todo" en unos minutos.'
  }
  return 'Algunos pedidos no se pudieron enviar a Google Calendar. Intenta "Sincronizar todo"; si sigue fallando, avisa a quien administra el sistema.'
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
          Cuando se active, cada pedido confirmado aparecerá solo en tu Google
          Calendar. Pídele a quien administra el sistema que la configure.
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
          <p className="mt-1 font-semibold">
            {describeSyncError(status.lastError)}
          </p>
        ) : null}
      </Notice>
      <CalendarSyncButton />
    </div>
  )
}
