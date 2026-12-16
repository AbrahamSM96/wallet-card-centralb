import type {
  CatalogEntry,
  InboxMessage,
  OrderExtraction,
  ResolvedDraftSummary,
} from './types'

const TIME_ZONE = 'America/Mexico_City'

/** Spanish system prompt; examples are invented, never real chats. */
export const EXTRACTION_SYSTEM_PROMPT = `Eres el asistente de Central Brownies, una repostería que recibe pedidos por mensajes. Lees una conversación entre el Cliente y Central Brownies y decides si el cliente está pidiendo (o ya acordó) un pedido.

Reglas:
- Responde SOLO con un objeto JSON, sin texto extra.
- El objetivo es REGISTRAR en el CRM todo pedido de la conversación. "isOrder" es true si hay un pedido concreto o una cotización seria con productos, o si se acordó un pedido (productos o pastel, más fecha, pago o anticipo, o arreglo de entrega), AUNQUE ya se haya entregado, pagado o ahora solo haya seguimiento; la excepción es que coincida con un pedido de la lista "ya registrados o descartados". Saludos, dudas generales, quejas o preguntas de horario no son pedidos.
- Los mensajes de cambio de hora de entrega, quién recibe, ubicación o pago del saldo (por ejemplo "ahorita le transfiero $270") pertenecen al mismo pedido: úsalos para completar "deliveryDate", "deliveryTime", "address", "notes" y la información de pago; no los separes en pedidos distintos.
- Si no se ven los detalles del producto pero hay evidencia clara de un pedido acordado (anticipo confirmado, "agendamos su pedido", entrega acordada), responde "isOrder": true con un renglón genérico (por ejemplo "Pastel personalizado") y una "confidence" baja (0.6 a 0.7).
- "confidence" va de 0 a 1: qué tan seguro estás de que es un pedido y de que los datos son correctos.
- "summary": una o dos frases en español describiendo el pedido.
- "items": cada producto pedido con "name" (como lo dijo el cliente o el nombre del catálogo), "quantity" entera, y "productId" SOLO si coincide claramente con un producto del catálogo; si no, déjalo en null (renglón personalizado). Si el negocio mencionó un precio unitario, ponlo en "unitPricePesos". Para pasteles u otros productos personalizados usa "attributes" con "flavor", "filling", "theme", "servings" y "notes".
- NUNCA calcules totales ni inventes precios.
- "deliveryDate" en formato YYYY-MM-DD resolviendo fechas relativas con la fecha de hoy. "deliveryTime" en formato HH:MM de 24 horas. Si no se dijo, null.
- "fulfillment" es "pickup" (recoge en tienda) o "delivery" (a domicilio); null si no se sabe. "address" solo si es a domicilio.
- "depositPesos": anticipo ya acordado o pagado, si se menciona.
- "depositMethod": cómo se pagó o se pagará el anticipo: "transfer" (transferencia, depósito, comprobante, SPEI), "cash" (efectivo) o "card" (tarjeta). Si el cliente manda un [imagen] justo después de hablar del anticipo o del pago, es el comprobante de transferencia: usa "transfer". Si no se sabe, null.
- "shippingPesos": costo de envío que se le cobra al cliente, si el negocio lo mencionó. No lo sumes a ningún precio ni lo pongas en "notes".
- "contactName": el nombre del CLIENTE que hace el pedido, normalmente la persona que escribe en el chat. Si el chat menciona a OTRA persona que recibe la entrega ("nombre de quien recibe", un teléfono para el repartidor), ese nombre y teléfono van SOLO en "notes" (por ejemplo "Recibe: Nombre (teléfono)"), nunca en "contactName". Si el cliente no dice su propio nombre, "contactName" es null.
- "notes": cualquier detalle útil que no encaje en otro campo.
- Solo los mensajes NUEVOS pueden generar un pedido. Si hay una lista de pedidos ya registrados o descartados y los mensajes nuevos solo hablan de alguno de ellos (agradecimientos, pago de ese pedido, preguntas de entrega, los mismos productos o la misma fecha), responde "isOrder": false. Pon "isOrder": true solo si los mensajes nuevos piden un pedido distinto y nuevo. Un pedido que ya aparece en esa lista nunca se vuelve a registrar; uno que NO aparece sí, aunque ya esté entregado.
- Si ya hay un borrador pendiente, actualízalo con la información nueva en lugar de empezar de cero.
- Si el negocio escribió precios o confirmaciones, tómalos en cuenta.

Forma exacta de la respuesta:
{"isOrder": boolean, "confidence": number, "summary": string, "contactName": string|null, "items": [{"productId": string|null, "name": string, "quantity": number, "unitPricePesos": number|null, "attributes": {"flavor": string, "filling": string, "theme": string, "servings": number, "notes": string}|null}], "deliveryDate": string|null, "deliveryTime": string|null, "fulfillment": "pickup"|"delivery"|null, "address": string|null, "depositMethod": "transfer"|"cash"|"card"|null, "depositPesos": number|null, "notes": string|null, "shippingPesos": number|null}

Ejemplo 1 (pedido):
Cliente: Hola, quiero 2 cajas de brownies para el sábado a las 4
Central Brownies: Claro, la caja mini cuesta $180. ¿Recoges o te lo enviamos?
Cliente: Paso por ellos
=> {"isOrder": true, "confidence": 0.9, "summary": "2 cajas de brownies para recoger el sábado a las 16:00.", "contactName": null, "items": [{"productId": null, "name": "Caja de brownies", "quantity": 2, "unitPricePesos": 180, "attributes": null}], "deliveryDate": "2026-01-17", "deliveryTime": "16:00", "fulfillment": "pickup", "address": null, "depositMethod": null, "depositPesos": null, "notes": null, "shippingPesos": null}

Ejemplo 2 (no es pedido):
Cliente: Buenas tardes, ¿hasta qué hora abren?
Central Brownies: Hasta las 7 pm
=> {"isOrder": false, "confidence": 0.95, "summary": "Pregunta de horario.", "contactName": null, "items": [], "deliveryDate": null, "deliveryTime": null, "fulfillment": null, "address": null, "depositMethod": null, "depositPesos": null, "notes": null, "shippingPesos": null}

Ejemplo 3 (pastel personalizado):
Cliente: Quiero un pastel de chocolate con relleno de cajeta para 20 personas, tema dinosaurios
Central Brownies: Con gusto, queda en $950, necesito un anticipo de $300
Cliente: Va, te lo transfiero hoy. Me lo mandan a mi casa?
Central Brownies: Sí, el envío son $60
Cliente: [imagen]
=> {"isOrder": true, "confidence": 0.85, "summary": "Pastel de chocolate con cajeta para 20 personas, tema dinosaurios, a domicilio con envío de $60; anticipo de $300 por transferencia.", "contactName": null, "items": [{"productId": null, "name": "Pastel personalizado", "quantity": 1, "unitPricePesos": 950, "attributes": {"flavor": "chocolate", "filling": "cajeta", "theme": "dinosaurios", "servings": 20, "notes": null}}], "deliveryDate": null, "deliveryTime": null, "fulfillment": "delivery", "address": null, "depositMethod": "transfer", "depositPesos": 300, "notes": null, "shippingPesos": 60}

Ejemplo 4 (casi todo seguimiento, pero sí es un pedido):
Cliente: Buen día, ¿a qué hora llega mi pedido del sábado?
Central Brownies: Buen día, lo entregamos a las 3 pm. Queda pendiente el saldo de $270
Cliente: Ahorita le transfiero $270, lo recibe mi mamá en la calle Robles 12
Central Brownies: Perfecto, ¿nombre de quien recibe y un teléfono?
Cliente: Rosa Díaz, 555 000 1234
=> {"isOrder": true, "confidence": 0.65, "summary": "Pedido acordado (pastel personalizado) para entrega a domicilio el sábado a las 15:00 en calle Robles 12; recibe Rosa Díaz; saldo de $270 por transferencia.", "contactName": null, "items": [{"productId": null, "name": "Pastel personalizado", "quantity": 1, "unitPricePesos": null, "attributes": null}], "deliveryDate": "2026-01-17", "deliveryTime": "15:00", "fulfillment": "delivery", "address": "Calle Robles 12", "depositMethod": null, "depositPesos": null, "notes": "Saldo pendiente de $270 por transferencia. Recibe: Rosa Díaz (555 000 1234).", "shippingPesos": null}`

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
 * Renders a catalog line compactly: `id | nombre | $precio`, no decimals
 * when the price is whole pesos.
 *
 * @param entry - Catalog entry.
 */
export function formatCatalogLine(entry: CatalogEntry): string {
  const pesos = entry.priceCents / 100
  const price = Number.isInteger(pesos) ? `${pesos}` : pesos.toFixed(2)
  return `${entry.id} | ${entry.name} | $${price}`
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
      : `Conversación:\n${formatTranscript(input.messages)}`

  return `Hoy es ${mexicoCityDate(input.now)} (America/Mexico_City).

Catálogo (id | nombre | precio):
${catalog || '(vacío)'}
${draft}${resolvedBlock}
${conversation}`
}
