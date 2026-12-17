'use client'

import { SearchField } from '@/components/molecules/search-field'
import { matchesProductSearch } from '@/domain/catalog/product-filters'
import { formatPesos } from '@/lib/money'
import { useState } from 'react'

import type { OrderCatalogOption } from './order-form-model'

type OrderProductPickerProps = {
  onAdd: (option: OrderCatalogOption) => void
  options: OrderCatalogOption[]
  /** Id of the search input, so the parent can return focus to it. */
  searchId: string
}

const MAX_RESULTS = 8

/**
 * Searches the active catalog and adds a product as a new order line.
 *
 * @param props - Catalog options and the add handler.
 * @param props.onAdd - Called with the product the administrator picked.
 * @param props.options - Catalog products (inactive ones are ignored here).
 * @param props.searchId - Id of the search input.
 */
export function OrderProductPicker({
  onAdd,
  options,
  searchId,
}: OrderProductPickerProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const trimmed = query.trim()
  const results = trimmed
    ? options
        .filter(
          (option) => option.active && matchesProductSearch(option, trimmed)
        )
        .slice(0, MAX_RESULTS)
    : []

  /**
   * Adds the picked product and clears the search for the next one.
   *
   * @param option - Catalog product to add.
   */
  function addOption(option: OrderCatalogOption): void {
    onAdd(option)
    setQuery('')
  }

  return (
    <div className="space-y-3">
      <SearchField
        id={searchId}
        label="Buscar producto del catálogo"
        onChange={setQuery}
        placeholder="Buscar producto por nombre…"
        value={query}
      />
      {trimmed ? (
        <div aria-live="polite">
          {results.length === 0 ? (
            <p className="text-sm text-cacao">
              No encontramos productos activos con ese nombre. Si es un pedido
              especial, usa producto personalizado.
            </p>
          ) : (
            <ul className="divide-y divide-cacao/15 rounded-2xl border border-cacao/20 bg-white">
              {results.map((option) => (
                <li key={option.id}>
                  <button
                    className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
                    onClick={() => addOption(option)}
                    type="button"
                  >
                    <span className="flex min-w-0 items-center gap-2">
                      <span aria-hidden="true">{option.emoji ?? '🍫'}</span>
                      <span className="truncate font-semibold">
                        {option.name}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-semibold tabular-nums">
                      {formatPesos(option.priceCents)}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  )
}
