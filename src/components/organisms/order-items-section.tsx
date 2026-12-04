import { Button } from '@/components/atoms/button'
import { OrderFormSection } from '@/components/organisms/order-form-section'
import { OrderItemRow } from '@/components/organisms/order-item-row'
import { OrderProductPicker } from '@/components/organisms/order-product-picker'

import {
  createCatalogLine,
  createCustomLine,
  type OrderCatalogOption,
  type OrderDraftLine,
} from './order-form-model'

type OrderItemsSectionProps = {
  catalog: OrderCatalogOption[]
  lines: OrderDraftLine[]
  onChange: (lines: OrderDraftLine[]) => void
}

/**
 * Order lines: catalog products with quantity and price, or custom lines.
 *
 * @param props - Catalog options, current lines, and change handler.
 * @param props.catalog - Catalog products available to add.
 * @param props.lines - Current order lines.
 * @param props.onChange - Called with the next list of lines.
 */
export function OrderItemsSection({
  catalog,
  lines,
  onChange,
}: OrderItemsSectionProps): React.JSX.Element {
  /**
   * Replaces one line with its edited copy.
   *
   * @param next - Edited line.
   */
  function replaceLine(next: OrderDraftLine): void {
    onChange(lines.map((line) => (line.id === next.id ? next : line)))
  }

  /**
   * Removes one line from the order.
   *
   * @param id - Identifier of the line to remove.
   */
  function removeLine(id: string): void {
    onChange(lines.filter((line) => line.id !== id))
  }

  return (
    <OrderFormSection title="Productos">
      {lines.length === 0 ? (
        <p className="text-sm text-cacao">
          Agrega productos del catálogo o un producto personalizado (pastel,
          desayuno).
        </p>
      ) : (
        <div className="space-y-3">
          {lines.map((line, index) => (
            <OrderItemRow
              key={line.id}
              line={line}
              onChange={replaceLine}
              onRemove={() => removeLine(line.id)}
              position={index + 1}
            />
          ))}
        </div>
      )}
      <div className="space-y-4 border-t border-cacao/15 pt-4">
        <OrderProductPicker
          onAdd={(option) => onChange([...lines, createCatalogLine(option)])}
          options={catalog}
        />
        <Button
          className="min-h-11"
          onClick={() => onChange([...lines, createCustomLine()])}
          type="button"
          variant="outline"
        >
          Producto personalizado
        </Button>
      </div>
    </OrderFormSection>
  )
}
