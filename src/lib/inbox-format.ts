import {
  type AiQuotaStatus,
  DAILY_LIMIT_SECONDS,
} from '@/domain/inbox/ai-quota'
import type { InboxErrorCode } from '@/domain/inbox/errors'
import {
  isWhatsAppSyncOverdue,
  nextWhatsAppSyncAt,
} from '@/domain/inbox/sync-run'
import type { IntegrationStatusView } from '@/domain/inbox/views'
import { formatMexicoDate } from '@/lib/order-dates'

const MEXICO_CITY_TIME_ZONE = 'America/Mexico_City'
const MINUTE_MS = 60_000
const DAY_MS = 24 * 60 * MINUTE_MS

/** Drafts below this confidence get the "Revisar con cuidado" badge. */
export const LOW_CONFIDENCE_THRESHOLD = 0.75

/**
 * Tells whether a draft's confidence is low enough to ask for extra care.
 *
 * @param confidence - Model confidence between 0 and 1.
 */
export function isLowConfidence(confidence: number): boolean {
  return confidence < LOW_CONFIDENCE_THRESHOLD
}

/**
 * Formats a stored instant as a time of day in Mexico City, e.g. "14:05".
 *
 * @param date - Instant to format.
 */
export function formatMexicoTime(date: Date): string {
  return new Intl.DateTimeFormat('es-MX', {
    hour: '2-digit',
    hourCycle: 'h23',
    minute: '2-digit',
    timeZone: MEXICO_CITY_TIME_ZONE,
  }).format(date)
}

/**
 * Formats an instant as a Mexico City calendar day key, YYYY-MM-DD.
 *
 * @param date - Instant to convert.
 */
export function mexicoCityDayKey(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: MEXICO_CITY_TIME_ZONE,
    year: 'numeric',
  }).format(date)
}

/**
 * Labels the day of a message in the transcript separators.
 *
 * "Hoy" and "Ayer" are relative to `now`; other days read like
 * "viernes 4 de diciembre".
 *
 * @param date - Message instant.
 * @param now - Current instant.
 */
export function formatMexicoDayLabel(date: Date, now: Date): string {
  const dayKey = mexicoCityDayKey(date)
  if (dayKey === mexicoCityDayKey(now)) return 'Hoy'
  if (dayKey === mexicoCityDayKey(new Date(now.getTime() - DAY_MS))) {
    return 'Ayer'
  }
  return new Intl.DateTimeFormat('es-MX', {
    day: 'numeric',
    month: 'long',
    timeZone: MEXICO_CITY_TIME_ZONE,
    weekday: 'long',
  }).format(date)
}

/**
 * Labels a chat's last message in the conversation list, like a messaging
 * app: the time today, "Ayer", the weekday within a week, then the date.
 *
 * @param date - Last message instant.
 * @param now - Current instant.
 */
export function formatChatListTime(date: Date, now: Date): string {
  const dayKey = mexicoCityDayKey(date)
  if (dayKey === mexicoCityDayKey(now)) return formatMexicoTime(date)
  if (dayKey === mexicoCityDayKey(new Date(now.getTime() - DAY_MS))) {
    return 'Ayer'
  }
  const days = Math.round(
    (Date.parse(mexicoCityDayKey(now)) - Date.parse(dayKey)) / DAY_MS
  )
  if (days > 0 && days < 7) {
    return new Intl.DateTimeFormat('es-MX', {
      timeZone: MEXICO_CITY_TIME_ZONE,
      weekday: 'long',
    }).format(date)
  }
  return new Intl.DateTimeFormat('es-MX', {
    day: '2-digit',
    month: '2-digit',
    timeZone: MEXICO_CITY_TIME_ZONE,
    year: '2-digit',
  }).format(date)
}

/**
 * Describes how long ago an instant was, in Spanish.
 *
 * Within a week it reads "hace 12 min", "hace 3 h" or "hace 2 d"; older
 * instants show their calendar date instead.
 *
 * @param date - Instant in the past.
 * @param now - Current instant.
 */
export function formatRelativeTime(date: Date, now: Date): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / MINUTE_MS)
  if (minutes < 1) return 'hace un momento'
  if (minutes < 60) return `hace ${minutes} min`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `hace ${hours} h`
  const days = Math.floor(hours / 24)
  if (days < 7) return `hace ${days} d`
  return formatMexicoDate(date)
}

/** What the panel shows about the WhatsApp reader. */
export type WhatsAppSyncNotice = {
  /** Second line with the last error or the last sync count. */
  detail: string | null
  /** Expected next automatic run; null when overdue or never synced. */
  nextSyncAt: Date | null
  /** Headline: "Última sincronización hace 3 min" or the warning. */
  title: string
  tone: 'ok' | 'warning'
}

/**
 * Builds the sync headline for the inbox status strip.
 *
 * The Mac syncs at fixed clock hours (`nextWhatsAppSyncAt`); a run later than
 * the next one plus the grace period, a reader error, or no run at all is a warning.
 *
 * @param sync - Reader status from the database, or null when it never ran.
 * @param now - Current instant.
 */
export function describeWhatsAppSync(
  sync: IntegrationStatusView['whatsappSync'],
  now: Date
): WhatsAppSyncNotice {
  if (!sync?.lastSyncAt) {
    return {
      detail: 'Todavía no se han recibido mensajes desde la Mac.',
      nextSyncAt: null,
      title: 'La Mac no está sincronizando',
      tone: 'warning',
    }
  }

  const ago = formatRelativeTime(sync.lastSyncAt, now)
  const nextSyncAt = nextWhatsAppSyncAt(sync.lastSyncAt)
  if (isWhatsAppSyncOverdue(nextSyncAt, now)) {
    return {
      detail: `Última sincronización ${ago}. Revisa que la Mac esté encendida y despierta.`,
      nextSyncAt: null,
      title: 'La sincronización automática está atrasada',
      tone: 'warning',
    }
  }

  const title = `Última sincronización ${ago}`
  if (sync.lastError) {
    return {
      detail: `Último error del lector: ${sync.lastError}`,
      nextSyncAt,
      title,
      tone: 'warning',
    }
  }
  return {
    detail:
      sync.lastSyncCount === 1
        ? '1 mensaje nuevo.'
        : `${sync.lastSyncCount} mensajes nuevos.`,
    nextSyncAt,
    title,
    tone: 'ok',
  }
}

/**
 * Countdown line for the next automatic sync.
 *
 * @param nextSyncAt - Expected next run.
 * @param now - Current instant.
 */
export function formatSyncCountdown(nextSyncAt: Date, now: Date): string {
  const remaining = nextSyncAt.getTime() - now.getTime()
  if (remaining <= 0) return 'La Mac sincronizará en cualquier momento.'
  return `Próxima sincronización automática en ${formatWaitDuration(remaining)}.`
}

/** Remaining AI analyses at or below this count raise a warning. */
export const LOW_QUOTA_THRESHOLD = 10

/** What the panel shows about the AI provider quota. */
export type AiQuotaNotice = {
  message: string
  tone: 'info' | 'warning'
}

/**
 * Formats a wait in Spanish: "2 h 52 min", "45 min" or "30 s".
 *
 * Minutes round up, so the text never promises a sooner reset.
 *
 * @param ms - Wait in milliseconds.
 */
export function formatWaitDuration(ms: number): string {
  const safe = Math.max(0, ms)
  if (safe < MINUTE_MS) return `${Math.max(1, Math.ceil(safe / 1000))} s`
  const totalMinutes = Math.ceil(safe / MINUTE_MS)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes} min`
  return minutes === 0 ? `${hours} h` : `${hours} h ${minutes} min`
}

/**
 * Builds the "se acabaron los análisis de hoy" sentence with the wait and the
 * Mexico City clock time of the reset.
 *
 * @param until - Instant the quota resets.
 * @param now - Current instant.
 */
function describeDayLimit(until: Date, now: Date): string {
  return `Se acabaron los análisis de IA de hoy (Groq). Se reinicia en ${formatWaitDuration(until.getTime() - now.getTime())}, aprox. a las ${formatMexicoTime(until)}.`
}

/**
 * Builds the per-minute limit sentence.
 *
 * @param until - Instant the minute window ends.
 * @param now - Current instant.
 */
function describeMinuteLimit(until: Date, now: Date): string {
  return `La IA llegó a su límite por minuto. Vuelve a intentar en ${formatWaitDuration(until.getTime() - now.getTime())}.`
}

/**
 * Builds the AI quota message for the inbox, or null when nothing is known.
 *
 * An active 429 window wins; otherwise it shows the daily requests left,
 * warning when few remain, or "cuota reiniciada" once the reset has passed.
 *
 * @param quota - Latest stored quota, or null if never synced.
 * @param now - Current instant.
 */
export function describeAiQuota(
  quota: AiQuotaStatus | null,
  now: Date
): AiQuotaNotice | null {
  if (!quota) return null
  if (
    quota.rateLimitedUntil &&
    quota.rateLimitedUntil.getTime() > now.getTime()
  ) {
    return {
      message:
        quota.rateLimitKind === 'minute'
          ? describeMinuteLimit(quota.rateLimitedUntil, now)
          : describeDayLimit(quota.rateLimitedUntil, now),
      tone: 'warning',
    }
  }
  const { limitRequests, remainingRequests, requestsResetAt } = quota
  if (remainingRequests === null || limitRequests === null) return null
  if (requestsResetAt && requestsResetAt.getTime() <= now.getTime()) {
    return { message: 'IA: cuota reiniciada', tone: 'info' }
  }
  const reset = requestsResetAt
    ? ` · se reinicia en ${formatWaitDuration(requestsResetAt.getTime() - now.getTime())}`
    : ''
  if (remainingRequests === 0 && requestsResetAt) {
    return { message: describeDayLimit(requestsResetAt, now), tone: 'warning' }
  }
  if (remainingRequests <= LOW_QUOTA_THRESHOLD) {
    return {
      message: `Quedan pocos análisis de IA hoy (${remainingRequests} de ${limitRequests})${reset}`,
      tone: 'warning',
    }
  }
  return {
    message: `IA: quedan ${remainingRequests} de ${limitRequests} análisis hoy${reset}`,
    tone: 'info',
  }
}

/**
 * Builds the "Analizar ahora" error for a 429, with the wait when known.
 *
 * @param retryAfterSeconds - Provider wait hint, or null.
 * @param now - Current instant.
 */
export function describeRateLimitError(
  retryAfterSeconds: number | null,
  now: Date
): string {
  if (retryAfterSeconds === null) {
    return 'La IA llegó a su límite por minuto. Intenta de nuevo en un minuto.'
  }
  const until = new Date(now.getTime() + retryAfterSeconds * 1000)
  return retryAfterSeconds > DAILY_LIMIT_SECONDS
    ? describeDayLimit(until, now)
    : describeMinuteLimit(until, now)
}

/**
 * Builds the conversation notice for failed analyses, naming the cause when
 * the chat is too large for the model.
 *
 * @param failures - Consecutive failed analyses (greater than zero).
 * @param code - Cause of the latest failure, if stored.
 */
export function describeAnalysisFailure(
  failures: number,
  code: InboxErrorCode | null
): string {
  const attempts = `${failures} ${failures === 1 ? 'intento' : 'intentos'}`
  return code === 'AI_REQUEST_TOO_LARGE'
    ? `Este chat es muy grande para la IA (${attempts}). Crea el pedido a mano.`
    : `La IA falló al analizar este chat (${attempts}).`
}
