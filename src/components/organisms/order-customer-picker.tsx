'use client'

import { searchCustomersAction } from '@/app/(admin)/admin/pedidos/lookup-actions'
import { Badge } from '@/components/atoms/badge'
import { Button } from '@/components/atoms/button'
import { SearchField } from '@/components/molecules/search-field'
import type { OrderCustomerOption } from '@/domain/orders/views'
import { useEffect, useRef, useState } from 'react'

import type { OrderCustomerChoice } from './order-form-model'

const SEARCH_ID = 'order-customer-search'
const REMOVE_ID = 'order-customer-remove'

type OrderCustomerPickerProps = {
  onSelect: (customer: OrderCustomerChoice | null) => void
  selected: OrderCustomerChoice | null
}

/**
 * Lets the administrator link an existing customer or leave the order without one.
 *
 * @param props - Selected customer and selection handler.
 * @param props.onSelect - Called with the chosen customer, or null to unlink.
 * @param props.selected - Customer currently linked to the order.
 */
export function OrderCustomerPicker({
  onSelect,
  selected,
}: OrderCustomerPickerProps): React.JSX.Element {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<OrderCustomerOption[]>([])
  const [isSearching, setIsSearching] = useState(false)
  const [searchFailed, setSearchFailed] = useState(false)
  const [retryCount, setRetryCount] = useState(0)
  const requestRef = useRef(0)
  // Element id to focus after picking or removing a customer; null keeps the
  // initial render (e.g. a prefilled draft) from stealing focus.
  const focusTargetRef = useRef<string | null>(null)

  useEffect(() => {
    const target = focusTargetRef.current
    if (!target) return
    focusTargetRef.current = null
    document.getElementById(target)?.focus()
  }, [selected])

  useEffect(() => {
    const trimmed = query.trim()
    const requestId = requestRef.current + 1
    requestRef.current = requestId
    if (!trimmed) return

    const timeout = window.setTimeout(() => {
      setIsSearching(true)
      setSearchFailed(false)
      void runSearch(trimmed, requestId)
    }, 250)

    /**
     * Loads matches for the typed text unless a newer search has started.
     *
     * @param text - Trimmed search text.
     * @param id - Identifier of this request.
     */
    async function runSearch(text: string, id: number): Promise<void> {
      try {
        const found = await searchCustomersAction(text)
        if (requestRef.current === id) setResults(found)
      } catch {
        // A failed search must not read as "no customer", or the admin may
        // type the contact by hand and duplicate an existing customer.
        if (requestRef.current === id) {
          setResults([])
          setSearchFailed(true)
        }
      } finally {
        if (requestRef.current === id) setIsSearching(false)
      }
    }

    return (): void => window.clearTimeout(timeout)
  }, [query, retryCount])

  /**
   * Links a customer and moves focus to its remove action.
   *
   * @param customer - Customer to link, or null to unlink.
   */
  function choose(customer: OrderCustomerChoice | null): void {
    focusTargetRef.current = customer ? REMOVE_ID : SEARCH_ID
    onSelect(customer)
  }

  if (selected) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-cacao/20 bg-crema/60 p-4">
        <div className="min-w-0">
          <p className="font-semibold">{selected.name}</p>
          <p className="text-sm text-cacao tabular-nums">{selected.phone}</p>
          {selected.hasActiveCard === null ? null : (
            <div className="mt-2">
              <Badge tone={selected.hasActiveCard ? 'green' : 'stone'}>
                {selected.hasActiveCard ? 'Con tarjeta activa' : 'Sin tarjeta'}
              </Badge>
            </div>
          )}
        </div>
        <Button
          className="min-h-11"
          id={REMOVE_ID}
          onClick={() => choose(null)}
          type="button"
          variant="outline"
        >
          Quitar cliente
        </Button>
      </div>
    )
  }

  return (
    <div className="space-y-3">
      <SearchField
        id={SEARCH_ID}
        label="Buscar cliente existente"
        onChange={setQuery}
        placeholder="Buscar por nombre o teléfono…"
        value={query}
      />
      {query.trim() ? (
        <div aria-busy={isSearching} aria-live="polite">
          {searchFailed && !isSearching ? (
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-cacao">
              <p>
                No pudimos buscar clientes. Revisa la conexión antes de capturar
                uno nuevo.
              </p>
              <Button
                className="min-h-11"
                onClick={() => setRetryCount((count) => count + 1)}
                type="button"
                variant="outline"
              >
                Reintentar
              </Button>
            </div>
          ) : null}
          {results.length === 0 && !isSearching && !searchFailed ? (
            <p className="text-sm text-cacao">
              No encontramos clientes con ese dato. Escribe el nombre y teléfono
              abajo.
            </p>
          ) : null}
          {results.length > 0 ? (
            <ul className="divide-y divide-cacao/15 rounded-2xl border border-cacao/20 bg-white">
              {results.map((customer) => (
                <li key={customer.id}>
                  <button
                    className="flex min-h-11 w-full items-center justify-between gap-3 px-4 py-2 text-left transition-colors hover:bg-crema focus-visible:ring-2 focus-visible:ring-cacao focus-visible:outline-none"
                    onClick={() => {
                      choose({
                        hasActiveCard: customer.hasActiveCard,
                        id: customer.id,
                        name: customer.name,
                        phone: customer.phone,
                      })
                      setQuery('')
                    }}
                    type="button"
                  >
                    <span className="min-w-0">
                      <span className="block truncate font-semibold">
                        {customer.name}
                      </span>
                      <span className="block text-xs text-cacao tabular-nums">
                        {customer.phone}
                      </span>
                    </span>
                    <Badge tone={customer.hasActiveCard ? 'green' : 'stone'}>
                      {customer.hasActiveCard ? 'Con tarjeta' : 'Sin tarjeta'}
                    </Badge>
                  </button>
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}
