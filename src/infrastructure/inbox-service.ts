import { env } from '@/config/env'
import { InboxService } from '@/domain/inbox/inbox-service'
import { OpenAiCompatibleOrderExtractor } from '@/infrastructure/ai/openai-compatible-order-extractor'
import { listActiveCatalogEntries } from '@/infrastructure/db/inbox-catalog'
import { DrizzleAiQuotaRecorder } from '@/infrastructure/db/repositories/drizzle-ai-quota-recorder'
import {
  DrizzleInboxStore,
  DrizzleInboxUnitOfWork,
} from '@/infrastructure/db/repositories/drizzle-inbox-repository'
import { ServerLogger } from '@/infrastructure/server-logger'

/** True when the three optional `AI_*` variables are all configured. */
export const isAiConfigured = Boolean(
  env.AI_API_KEY && env.AI_BASE_URL && env.AI_MODEL
)

export const inboxService = new InboxService({
  catalog: { listActive: listActiveCatalogEntries },
  extractor:
    env.AI_API_KEY && env.AI_BASE_URL && env.AI_MODEL
      ? new OpenAiCompatibleOrderExtractor({
          apiKey: env.AI_API_KEY,
          baseUrl: env.AI_BASE_URL,
          logger: new ServerLogger(),
          model: env.AI_MODEL,
          quotaRecorder: new DrizzleAiQuotaRecorder(),
        })
      : null,
  logger: new ServerLogger(),
  store: new DrizzleInboxStore(),
  unitOfWork: new DrizzleInboxUnitOfWork(),
})
