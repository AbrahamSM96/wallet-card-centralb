'use client'

import {
  drainAnalysisAction,
  queuePendingAnalysisAction,
} from '@/app/(admin)/admin/bandeja/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { Sparkles } from 'lucide-react'
import { useRef, useState } from 'react'

/** A rate limit longer than this (the daily one) stops the run. */
const MAX_WAIT_MS = 5 * 60_000

type AnalyzePendingPanelProps = {
  aiConfigured: boolean
  /** Conversations with unseen messages plus those already queued. */
  pending: number
}

type Progress = {
  done: number
  drafted: number
  failed: number
  /** Seconds left while waiting out the provider's rate limit. */
  waitSeconds: number | null
  total: number
}

type Result = { message: string; tone: 'error' | 'success' }

/**
 * Inbox-wide "Analizar pendientes" button: queues every chat with unseen
 * messages, then drains the queue batch by batch at the pace the provider
 * allows, waiting out per-minute rate limits.
 *
 * @param props - Pending count and whether the AI is configured.
 * @param props.aiConfigured - False disables the button.
 * @param props.pending - Chats waiting for analysis when the page rendered.
 */
export function AnalyzePendingPanel({
  aiConfigured,
  pending,
}: AnalyzePendingPanelProps): React.JSX.Element {
  const [progress, setProgress] = useState<Progress | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const stopped = useRef(false)

  /**
   * Waits until the given instant, one second at a time, so the countdown
   * updates and Detener takes effect right away.
   *
   * @param until - Instant the provider accepts requests again.
   */
  async function waitUntil(until: Date): Promise<void> {
    while (!stopped.current) {
      const left = Math.ceil((until.getTime() - Date.now()) / 1000)
      if (left <= 0) break
      setProgress((p) => (p ? { ...p, waitSeconds: left } : p))
      await new Promise((resolve) => setTimeout(resolve, 1000))
    }
    setProgress((p) => (p ? { ...p, waitSeconds: null } : p))
  }

  /** Queues the pending chats and drains them until done or stopped. */
  async function run(): Promise<void> {
    stopped.current = false
    setResult(null)
    const queued = await queuePendingAnalysisAction()
    if ('error' in queued) {
      setResult({ message: queued.error, tone: 'error' })
      return
    }
    if (queued.queued === 0) {
      setResult({ message: 'No hay chats pendientes.', tone: 'success' })
      return
    }

    let current: Progress = {
      done: 0,
      drafted: 0,
      failed: 0,
      total: queued.queued,
      waitSeconds: null,
    }
    setProgress(current)
    let stopReason: Result | null = null

    while (!stopped.current) {
      const state = await drainAnalysisAction()
      if ('error' in state) {
        stopReason = { message: state.error, tone: 'error' }
        break
      }
      const done = current.done + state.analyzed + state.failed
      current = {
        done,
        drafted: current.drafted + state.drafted,
        failed: current.failed + state.failed,
        total: Math.max(current.total, done + state.remaining),
        waitSeconds: null,
      }
      setProgress(current)
      if (state.remaining === 0) break

      if (state.retryAt) {
        const until = new Date(state.retryAt)
        if (until.getTime() - Date.now() > MAX_WAIT_MS) {
          stopReason = {
            message:
              'La IA llegó a su límite diario. Los chats quedan en cola y se analizarán cuando se libere.',
            tone: 'error',
          }
          break
        }
        await waitUntil(until)
      } else if (state.analyzed + state.failed === 0) {
        // Nothing could be claimed: another run is already draining them.
        stopReason = {
          message:
            'Otra pestaña o la sincronización ya está analizando estos chats.',
          tone: 'error',
        }
        break
      }
    }

    setProgress(null)
    const summary = `${current.done} analizados · ${current.drafted} borradores${current.failed ? ` · ${current.failed} fallaron` : ''}`
    setResult(
      stopReason
        ? { message: `${stopReason.message} (${summary})`, tone: 'error' }
        : {
            message: stopped.current
              ? `Detenido. ${summary}. Los demás siguen en cola.`
              : `Listo: ${summary}.`,
            tone: 'success',
          }
    )
  }

  const running = progress !== null
  const disabled = !aiConfigured || (pending === 0 && !running)

  return (
    <div className="space-y-3 rounded-[24px] border border-cacao/15 bg-white p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="font-semibold">
            {pending === 1
              ? '1 chat sin analizar'
              : `${pending} chats sin analizar`}
          </p>
          <p className="text-sm text-cacao">
            La IA lee cada chat y arma un borrador si hay pedido. Va a
            aproximadamente 1 chat por minuto por el límite del plan gratuito.
          </p>
        </div>
        {running ? (
          <Button
            onClick={(): void => {
              stopped.current = true
            }}
            variant="outline"
          >
            Detener
          </Button>
        ) : (
          <Button
            disabled={disabled}
            onClick={(): void => {
              void run()
            }}
          >
            <Sparkles aria-hidden="true" />
            Analizar pendientes
          </Button>
        )}
      </div>

      {progress ? (
        <div aria-live="polite" className="space-y-2">
          <progress
            aria-label="Progreso del análisis"
            className="h-2 w-full appearance-none overflow-hidden rounded-full [&::-moz-progress-bar]:bg-caramelo [&::-webkit-progress-bar]:bg-cacao/10 [&::-webkit-progress-value]:bg-caramelo"
            max={Math.max(progress.total, 1)}
            value={progress.done}
          />
          <p className="text-sm text-cacao tabular-nums">
            {progress.waitSeconds !== null
              ? `Esperando el límite de la IA: ${progress.waitSeconds} s…`
              : `Analizando ${Math.min(progress.done + 1, progress.total)} de ${progress.total}…`}{' '}
            {progress.drafted > 0
              ? `${progress.drafted} borradores nuevos.`
              : null}
          </p>
        </div>
      ) : null}

      <div aria-live="polite">
        {result ? <Alert tone={result.tone}>{result.message}</Alert> : null}
      </div>
    </div>
  )
}
