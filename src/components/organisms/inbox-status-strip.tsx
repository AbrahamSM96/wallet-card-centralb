import { Notice } from '@/components/molecules/notice'
import { SyncWhatsAppForm } from '@/components/organisms/sync-whatsapp-form'
import { syncRequestState } from '@/domain/inbox/sync-request'
import type { IntegrationStatusView } from '@/domain/inbox/views'
import { describeAiQuota, describeWhatsAppSync } from '@/lib/inbox-format'

type InboxStatusStripProps = {
  now: Date
  status: IntegrationStatusView
}

/**
 * Shows the last WhatsApp sync with the button to sync now, and whether the
 * AI is configured.
 *
 * @param props - Integration status and the current instant.
 * @param props.now - Current instant, used for sync age.
 * @param props.status - Reader and AI status from the database.
 */
export function InboxStatusStrip({
  now,
  status,
}: InboxStatusStripProps): React.JSX.Element {
  const sync = describeWhatsAppSync(status.whatsappSync, now)
  const quota = describeAiQuota(status.aiQuota, now)
  return (
    <div className="space-y-2">
      <Notice tone={sync.tone === 'ok' ? 'info' : 'warning'}>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="font-semibold">{sync.title}</p>
            {sync.detail ? (
              <p className="mt-1 text-cacao">{sync.detail}</p>
            ) : null}
          </div>
          <SyncWhatsAppForm
            state={syncRequestState(status.whatsappSync, now)}
          />
        </div>
      </Notice>
      {quota ? <Notice tone={quota.tone}>{quota.message}</Notice> : null}
      {status.aiConfigured ? null : (
        <Notice tone="warning">
          <p className="font-semibold">
            IA no configurada: revisa los chats a mano.
          </p>
        </Notice>
      )}
    </div>
  )
}
