import { Notice } from '@/components/molecules/notice'
import { SyncCountdown } from '@/components/molecules/sync-countdown'
import type { IntegrationStatusView } from '@/domain/inbox/views'
import { describeAiQuota, describeWhatsAppSync } from '@/lib/inbox-format'

type InboxStatusStripProps = {
  now: Date
  status: IntegrationStatusView
}

/**
 * Shows whether the Mac reader is syncing, the countdown to its next run,
 * and whether the AI is configured.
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
        <p className="font-semibold">{sync.title}</p>
        {sync.detail ? <p className="mt-1 text-cacao">{sync.detail}</p> : null}
        {sync.nextSyncAt ? (
          <SyncCountdown nextSyncAt={sync.nextSyncAt} now={now} />
        ) : null}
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
