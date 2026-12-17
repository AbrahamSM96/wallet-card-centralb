'use client'

import { Button } from '@/components/atoms/button'
import { OrderFormSection } from '@/components/organisms/order-form-section'
import { OrderItemRow } from '@/components/organisms/order-item-row'
import { OrderProductPicker } from '@/components/organisms/order-product-picker'
import { useEffect, useRef, useState } from 'react'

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

type RemovedLine = {
  index: number
  line: OrderDraftLine
}

const PRODUCT_SEARCH_ID = 'order-product-search'
const UNDO_BUTTON_ID = 'order-line-undo'

/**
 * Display name of a line, falling back to its kind when a custom line has no
 * name yet.
 *
 * @param line - Draft line.
 */
function lineName(line: OrderDraftLine): string {
  return line.name.trim() || 'Producto personalizado'
}

/**
 * Order lines: catalog products with quantity and price, or custom lines.
 * Keeps keyboard focus on a sensible control after adding or removing a line
 * and offers a one-step undo for the last removal.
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
  const [removed, setRemoved] = useState<RemovedLine | null>(null)
  const [announcement, setAnnouncement] = useState('')
  // Element id to focus once the next render has committed.
  const focusTargetRef = useRef<string | null>(null)

  useEffect(() => {
    const target = focusTargetRef.current
    if (!target) return
    focusTargetRef.current = null
    document.getElementById(target)?.focus()
  })

  /**
   * Applies a new list of lines, dropping any pending undo.
   *
   * @param next - Next list of lines.
   */
  function commit(next: OrderDraftLine[]): void {
    setRemoved(null)
    onChange(next)
  }

  /**
   * Replaces one line with its edited copy.
   *
   * @param next - Edited line.
   */
  function replaceLine(next: OrderDraftLine): void {
    commit(lines.map((line) => (line.id === next.id ? next : line)))
  }

  /**
   * Adds a catalog product and keeps focus in the search for the next one.
   *
   * @param option - Catalog product to add.
   */
  function addCatalogLine(option: OrderCatalogOption): void {
    commit([...lines, createCatalogLine(option)])
    setAnnouncement(`Agregaste ${option.name}.`)
    focusTargetRef.current = PRODUCT_SEARCH_ID
  }

  /**
   * Adds an empty custom line and focuses its name field.
   */
  function addCustomLine(): void {
    const line = createCustomLine()
    commit([...lines, line])
    setAnnouncement('Agregaste un producto personalizado.')
    focusTargetRef.current = `line-${line.id}-name`
  }

  /**
   * Removes one line and moves focus to the undo action.
   *
   * @param id - Identifier of the line to remove.
   */
  function removeLine(id: string): void {
    const index = lines.findIndex((line) => line.id === id)
    const line = lines[index]
    if (!line) return
    onChange(lines.filter((current) => current.id !== id))
    setRemoved({ index, line })
    setAnnouncement(`Quitaste ${lineName(line)}.`)
    focusTargetRef.current = UNDO_BUTTON_ID
  }

  /**
   * Puts the last removed line back where it was.
   */
  function undoRemove(): void {
    if (!removed) return
    const next = [...lines]
    next.splice(Math.min(removed.index, next.length), 0, removed.line)
    commit(next)
    setAnnouncement(`Regresaste ${lineName(removed.line)}.`)
    focusTargetRef.current = `line-${removed.line.id}-remove`
  }

  return (
    <OrderFormSection title="Productos">
      <p aria-live="polite" className="sr-only">
        {announcement}
      </p>
      {lines.length === 0 && !removed ? (
        <p className="text-sm text-cacao">
          Agrega productos del catálogo o un producto personalizado (pastel,
          desayuno).
        </p>
      ) : null}
      {lines.length > 0 ? (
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
      ) : null}
      {removed ? (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-cacao/20 bg-crema/60 px-3 py-1 text-sm">
          <p className="min-w-0 break-words">
            Quitaste{' '}
            <span className="font-semibold">{lineName(removed.line)}</span>
          </p>
          <Button
            className="min-h-11"
            id={UNDO_BUTTON_ID}
            onClick={undoRemove}
            type="button"
            variant="ghost"
          >
            Deshacer
          </Button>
        </div>
      ) : null}
      <div className="space-y-4 border-t border-cacao/15 pt-4">
        <OrderProductPicker
          onAdd={addCatalogLine}
          options={catalog}
          searchId={PRODUCT_SEARCH_ID}
        />
        <Button
          className="min-h-11"
          onClick={addCustomLine}
          type="button"
          variant="outline"
        >
          Producto personalizado
        </Button>
      </div>
    </OrderFormSection>
  )
}
