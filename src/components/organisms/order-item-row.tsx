import { Button } from '@/components/atoms/button'
import { FormField } from '@/components/molecules/form-field'
import { TextAreaField } from '@/components/molecules/text-area-field'
import { formatPesos } from '@/lib/money'

import {
  type OrderDraftLine,
  parsePesosInput,
  parseQuantityInput,
  totalsLineOf,
} from './order-form-model'

type OrderItemRowProps = {
  line: OrderDraftLine
  onChange: (line: OrderDraftLine) => void
  onRemove: () => void
  position: number
}

/**
 * Edits one order line: a catalog product (quantity and optional price) or a
 * custom line (name, price, optional cost and cake details).
 *
 * @param props - Line, change and remove handlers, and its 1-based position.
 * @param props.line - Draft line to edit.
 * @param props.onChange - Called with the updated line.
 * @param props.onRemove - Removes the line from the order.
 * @param props.position - One-based position, for accessible names.
 */
export function OrderItemRow({
  line,
  onChange,
  onRemove,
  position,
}: OrderItemRowProps): React.JSX.Element {
  const { unitPriceCents } = totalsLineOf(line)
  const lineSubtotal = unitPriceCents * parseQuantityInput(line.quantity)
  const idPrefix = `line-${line.id}`
  const displayName =
    line.kind === 'custom' && line.name.trim() === ''
      ? 'Producto personalizado'
      : line.name
  const hasAttributes = Object.values(line.attributes).some(
    (value) => value.trim() !== ''
  )

  return (
    <article
      aria-label={`Producto ${position}`}
      className="space-y-4 rounded-2xl border border-cacao/20 bg-crema/40 p-4"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="font-semibold break-words">{displayName}</p>
          <p className="text-xs text-cacao">
            {line.kind === 'catalog'
              ? `Catálogo · ${line.productId}`
              : 'Personalizado'}
          </p>
        </div>
        <Button
          aria-label={`Quitar ${displayName} (producto ${position})`}
          className="min-h-11 shrink-0"
          id={`${idPrefix}-remove`}
          onClick={onRemove}
          type="button"
          variant="ghost"
        >
          Quitar
        </Button>
      </div>

      {line.kind === 'catalog' ? (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            className="h-11"
            id={`${idPrefix}-quantity`}
            inputMode="numeric"
            label="Cantidad"
            min={1}
            onChange={(event) =>
              onChange({ ...line, quantity: event.currentTarget.value })
            }
            step={1}
            type="number"
            value={line.quantity}
          />
          <FormField
            className="h-11"
            id={`${idPrefix}-price`}
            inputMode="decimal"
            label="Precio por pieza (opcional)"
            min={0}
            onChange={(event) =>
              onChange({ ...line, price: event.currentTarget.value })
            }
            placeholder={
              line.catalogPriceCents === null
                ? 'Precio del catálogo'
                : `${formatPesos(line.catalogPriceCents)} (catálogo)`
            }
            step="0.01"
            type="number"
            value={line.price}
          />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          <FormField
            className="h-11 sm:col-span-2"
            id={`${idPrefix}-name`}
            label="Nombre del producto"
            maxLength={160}
            onChange={(event) =>
              onChange({ ...line, name: event.currentTarget.value })
            }
            placeholder="Ej. Pastel de chocolate"
            required
            value={line.name}
          />
          <FormField
            className="h-11"
            id={`${idPrefix}-quantity`}
            inputMode="numeric"
            label="Cantidad"
            min={1}
            onChange={(event) =>
              onChange({ ...line, quantity: event.currentTarget.value })
            }
            step={1}
            type="number"
            value={line.quantity}
          />
          <FormField
            className="h-11"
            id={`${idPrefix}-price`}
            inputMode="decimal"
            label="Precio por pieza"
            min={0}
            onChange={(event) =>
              onChange({ ...line, price: event.currentTarget.value })
            }
            required
            step="0.01"
            type="number"
            value={line.price}
          />
          <FormField
            className="h-11 sm:col-span-2"
            id={`${idPrefix}-cost`}
            inputMode="decimal"
            label="Costo por pieza (opcional)"
            min={0}
            onChange={(event) =>
              onChange({ ...line, cost: event.currentTarget.value })
            }
            placeholder="Sin costo: la ganancia quedará incompleta"
            step="0.01"
            type="number"
            value={line.cost}
          />
          <details className="sm:col-span-2" open={hasAttributes}>
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-cacao">
              Detalles del pastel o pedido especial
            </summary>
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              <FormField
                className="h-11"
                id={`${idPrefix}-servings`}
                inputMode="numeric"
                label="Porciones"
                min={1}
                onChange={(event) =>
                  onChange({
                    ...line,
                    attributes: {
                      ...line.attributes,
                      servings: event.currentTarget.value,
                    },
                  })
                }
                step={1}
                type="number"
                value={line.attributes.servings}
              />
              <FormField
                className="h-11"
                id={`${idPrefix}-flavor`}
                label="Sabor"
                maxLength={500}
                onChange={(event) =>
                  onChange({
                    ...line,
                    attributes: {
                      ...line.attributes,
                      flavor: event.currentTarget.value,
                    },
                  })
                }
                value={line.attributes.flavor}
              />
              <FormField
                className="h-11"
                id={`${idPrefix}-filling`}
                label="Relleno"
                maxLength={500}
                onChange={(event) =>
                  onChange({
                    ...line,
                    attributes: {
                      ...line.attributes,
                      filling: event.currentTarget.value,
                    },
                  })
                }
                value={line.attributes.filling}
              />
              <FormField
                className="h-11"
                id={`${idPrefix}-theme`}
                label="Tema o decoración"
                maxLength={500}
                onChange={(event) =>
                  onChange({
                    ...line,
                    attributes: {
                      ...line.attributes,
                      theme: event.currentTarget.value,
                    },
                  })
                }
                value={line.attributes.theme}
              />
              <div className="sm:col-span-2">
                <TextAreaField
                  id={`${idPrefix}-notes`}
                  label="Notas del producto"
                  maxLength={500}
                  onChange={(event) =>
                    onChange({
                      ...line,
                      attributes: {
                        ...line.attributes,
                        notes: event.currentTarget.value,
                      },
                    })
                  }
                  rows={2}
                  value={line.attributes.notes}
                />
              </div>
            </div>
          </details>
        </div>
      )}

      <p className="text-sm text-cacao">
        Subtotal{' '}
        <span className="font-semibold text-chocolate tabular-nums">
          {formatPesos(lineSubtotal)}
        </span>
        {line.kind === 'custom' && parsePesosInput(line.cost) === null ? (
          <span className="ml-2 text-xs">· sin costo</span>
        ) : null}
      </p>
    </article>
  )
}
