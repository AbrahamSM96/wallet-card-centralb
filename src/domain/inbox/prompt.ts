import {
  ANALYSIS_INPUT_TOKEN_BUDGET,
  ANALYSIS_MIN_TRANSCRIPT_CHARS,
  type CatalogEntry,
  CHARS_PER_TOKEN,
  type InboxMessage,
  type OrderExtraction,
  type ResolvedDraftSummary,
} from './types'

const TIME_ZONE = 'America/Mexico_City'

/**
 * Spanish system prompt; examples are invented, never real chats. Kept
 * compact: it counts toward the provider's tokens-per-minute limit on every
 * request.
 */
export const EXTRACTION_SYSTEM_PROMPT = `Eres el asistente de Central Brownies, una repostería que recibe pedidos por mensajes. Lees un chat entre el Cliente y Central Brownies y registras en el CRM el pedido que contenga. Responde SOLO con un objeto JSON.

Reglas:
- "isOrder" es true si hay un pedido concreto, una cotización seria con productos o un pedido acordado (productos, fecha, pago, anticipo o entrega), AUNQUE ya se haya entregado, pagado o solo haya seguimiento. Saludos, dudas generales, quejas u horarios no son pedidos.
- Solo los mensajes NUEVOS pueden generar un pedido. Si los mensajes nuevos solo hablan de un pedido de la lista "ya registrados o descartados" (pago, entrega, agradecimientos, mismos productos o fecha), "isOrder" es false. Un pedido que NO está en esa lista sí se registra, aunque ya esté entregado.
- Si hay un borrador pendiente, actualízalo con lo nuevo.
- Cambios de hora, de quién recibe, de dirección o el pago del saldo son del mismo pedido: completan sus campos, no crean otro.
- Pedido acordado sin detalles del producto: un renglón genérico ("Pastel personalizado") y "confidence" de 0.6 a 0.7.
- "confidence" (0 a 1): certeza de que es pedido y de que los datos son correctos.
- "summary": una o dos frases en español.
- "items": "name" como lo dijo el cliente o como en el catálogo, "quantity" entera, "productId" solo si coincide claramente con el catálogo (si no, null). "unitPricePesos" solo si el negocio dijo el precio. Pasteles y productos personalizados llevan "attributes" (flavor, filling, theme, servings, notes); los demás, null.
- NUNCA calcules totales ni inventes precios.
- "deliveryDate" YYYY-MM-DD (resuelve fechas relativas con la fecha de hoy); "deliveryTime" HH:MM en 24 h.
- "fulfillment": "pickup" (recoge en tienda) o "delivery" (a domicilio). "address" solo si es a domicilio.
- "depositPesos": anticipo acordado o pagado. "depositMethod": "transfer" (transferencia, depósito, SPEI, comprobante), "cash" o "card". Un [imagen] del cliente justo después de hablar del pago es el comprobante: "transfer".
- "shippingPesos": envío que cobra el negocio; no lo sumes a nada ni lo pongas en "notes".
- "contactName": el nombre del CLIENTE que escribe. Si otra persona recibe la entrega, su nombre y teléfono van SOLO en "notes" ("Recibe: Nombre (teléfono)"). Si el cliente no dice su nombre, "contactName" es null.
- "notes": otros detalles útiles (texto de la nota, empaque, cambios).
- Todo dato que no se mencionó es null.

Forma exacta:
{"isOrder": boolean, "confidence": number, "summary": string, "contactName": string|null, "items": [{"productId": string|null, "name": string, "quantity": number, "unitPricePesos": number|null, "attributes": {"flavor": string, "filling": string, "theme": string, "servings": number, "notes": string}|null}], "deliveryDate": string|null, "deliveryTime": string|null, "fulfillment": "pickup"|"delivery"|null, "address": string|null, "depositMethod": "transfer"|"cash"|"card"|null, "depositPesos": number|null, "notes": string|null, "shippingPesos": number|null}

Ejemplo 1 (pastel personalizado):
Cliente: Quiero un pastel de chocolate con relleno de cajeta para 20 personas, tema dinosaurios
Central Brownies: Queda en $950, necesito un anticipo de $300
Cliente: Va, te lo transfiero. Me lo mandan a mi casa?
Central Brownies: Sí, el envío son $60
Cliente: [imagen]
=> {"isOrder": true, "confidence": 0.85, "summary": "Pastel de chocolate con cajeta para 20 personas, tema dinosaurios, a domicilio; anticipo de $300 por transferencia.", "contactName": null, "items": [{"productId": null, "name": "Pastel personalizado", "quantity": 1, "unitPricePesos": 950, "attributes": {"flavor": "chocolate", "filling": "cajeta", "theme": "dinosaurios", "servings": 20, "notes": null}}], "deliveryDate": null, "deliveryTime": null, "fulfillment": "delivery", "address": null, "depositMethod": "transfer", "depositPesos": 300, "notes": null, "shippingPesos": 60}

Ejemplo 2 (seguimiento, pero sí es pedido):
Cliente: ¿A qué hora llega mi pedido del sábado?
Central Brownies: A las 3 pm. Queda pendiente el saldo de $270
Cliente: Ahorita le transfiero, lo recibe mi mamá en calle Robles 12
Central Brownies: ¿Nombre de quien recibe y un teléfono?
Cliente: Rosa Díaz, 555 000 1234
=> {"isOrder": true, "confidence": 0.65, "summary": "Pedido acordado para entrega a domicilio el sábado a las 15:00 en calle Robles 12; saldo de $270 por transferencia.", "contactName": null, "items": [{"productId": null, "name": "Pastel personalizado", "quantity": 1, "unitPricePesos": null, "attributes": null}], "deliveryDate": "2026-01-17", "deliveryTime": "15:00", "fulfillment": "delivery", "address": "Calle Robles 12", "depositMethod": null, "depositPesos": null, "notes": "Saldo pendiente de $270 por transferencia. Recibe: Rosa Díaz (555 000 1234).", "shippingPesos": null}

Ejemplo 3 (no es pedido):
Cliente: ¿Hasta qué hora abren?
=> {"isOrder": false, "confidence": 0.95, "summary": "Pregunta de horario.", "contactName": null, "items": [], "deliveryDate": null, "deliveryTime": null, "fulfillment": null, "address": null, "depositMethod": null, "depositPesos": null, "notes": null, "shippingPesos": null}`

/**
 * Formats a date as YYYY-MM-DD in Mexico City time.
 *
 * @param date - Instant to format.
 */
export function mexicoCityDate(date: Date): string {
  return new Intl.DateTimeFormat('en-CA', {
    day: '2-digit',
    month: '2-digit',
    timeZone: TIME_ZONE,
    year: 'numeric',
  }).format(date)
}

/**
 * Formats an instant as "YYYY-MM-DD HH:MM" in Mexico City time.
 *
 * @param date - Instant to format.
 */
export function mexicoCityDateTime(date: Date): string {
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    hour12: false,
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).format(date)
  return `${mexicoCityDate(date)} ${time}`
}

export type ExtractionInput = {
  catalog: readonly CatalogEntry[]
  messages: readonly InboxMessage[]
  now: Date
  pendingDraft: OrderExtraction | null
  /** Already processed messages before the cutoff, context only. */
  previousMessages?: readonly InboxMessage[]
  /** Accepted or dismissed drafts the model must not repeat. */
  resolvedDrafts?: readonly ResolvedDraftSummary[]
}

/**
 * Renders messages as one timestamped line each.
 *
 * @param messages - Messages to render, oldest first.
 */
function formatTranscript(messages: readonly InboxMessage[]): string {
  return messages.map(formatMessageLine).join('\n')
}

/**
 * Renders one message as a timestamped transcript line.
 *
 * @param message - Message to render.
 */
export function formatMessageLine(message: InboxMessage): string {
  return `[${mexicoCityDateTime(message.sentAt)}] ${
    message.direction === 'in' ? 'Cliente' : 'Central Brownies'
  }: ${message.body}`
}

/**
 * Renders a catalog line compactly: `id | nombre`. Prices are left out: the
 * model never prices items from the catalog, and they cost tokens.
 *
 * @param entry - Catalog entry.
 */
export function formatCatalogLine(entry: CatalogEntry): string {
  return `${entry.id} | ${entry.name}`
}

/**
 * Builds the user message: today, catalog, current draft, resolved drafts
 * and transcript (split into previous and new messages when a cutoff exists).
 *
 * @param input - Conversation window and context.
 */
export function buildExtractionUserMessage(input: ExtractionInput): string {
  const catalog = input.catalog.map(formatCatalogLine).join('\n')
  const draft = input.pendingDraft
    ? `\nBorrador pendiente actual:\n${JSON.stringify(input.pendingDraft)}\n`
    : ''
  const resolved = input.resolvedDrafts ?? []
  const resolvedBlock =
    resolved.length > 0
      ? `\nPedidos ya registrados o descartados en este chat (NO los repitas):\n${resolved
          .map((item) =>
            item.status === 'accepted' && item.orderNumber
              ? `- ${item.orderNumber} (registrado): ${item.summary}`
              : `- (${item.status === 'accepted' ? 'registrado' : 'descartado'}): ${item.summary}`
          )
          .join('\n')}\n`
      : ''
  const previous = input.previousMessages ?? []
  const conversation =
    resolved.length > 0 || previous.length > 0
      ? `${
          previous.length > 0
            ? `Mensajes anteriores (ya procesados, solo contexto):\n${formatTranscript(previous)}\n\n`
            : ''
        }Mensajes nuevos:\n${formatTranscript(input.messages)}`
      : // Without this, the model mistakes an older order in the same chat
        // for one already registered and skips the newest one.
        `Este chat no tiene pedidos registrados ni descartados: registra el pedido más reciente aunque ya se haya entregado.\n\nConversación:\n${formatTranscript(input.messages)}`

  return `Hoy es ${mexicoCityDate(input.now)} (America/Mexico_City).

Catálogo (id | nombre):
${catalog || '(vacío)'}
${draft}${resolvedBlock}
${conversation}`
}

/**
 * Rough token count of a text. Spanish with timestamps averages about three
 * characters per token, so this errs on the high side.
 *
 * @param text - Text sent to the model.
 */
export function estimateTokens(text: string): number {
  return Math.ceil(text.length / CHARS_PER_TOKEN)
}

/**
 * Characters left for transcript lines once the system prompt, catalog,
 * draft and resolved drafts are counted against the input token budget.
 * Never below the minimum, so a huge catalog still leaves room to read.
 *
 * @param context - Everything the prompt carries except the messages.
 * @param tokenBudget - Input tokens allowed per request.
 */
export function transcriptCharBudget(
  context: Omit<ExtractionInput, 'messages' | 'previousMessages'>,
  tokenBudget: number = ANALYSIS_INPUT_TOKEN_BUDGET
): number {
  const fixed =
    estimateTokens(EXTRACTION_SYSTEM_PROMPT) +
    estimateTokens(buildExtractionUserMessage({ ...context, messages: [] }))
  return Math.max(
    ANALYSIS_MIN_TRANSCRIPT_CHARS,
    (tokenBudget - fixed) * CHARS_PER_TOKEN
  )
}
