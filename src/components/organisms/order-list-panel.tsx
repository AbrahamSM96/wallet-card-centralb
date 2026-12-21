'use client'

import { Button } from '@/components/atoms/button'
import { Select } from '@/components/atoms/select'
import { OptionChips } from '@/components/molecules/option-chips'
import { SearchField } from '@/components/molecules/search-field'
import { SegmentedFilter } from '@/components/molecules/segmented-filter'
import { OrderResultRow } from '@/components/organisms/order-result-row'
import {
  DEFAULT_ORDER_LIST_FILTERS,
  type OrderListFilters,
  type OrderStatusFilter,
} from '@/domain/orders/filters'
import {
  ORDER_CHANNEL_LABELS,
  ORDER_CHANNELS,
  type OrderChannel,
} from '@/domain/orders/types'
import type { OrderListRow } from '@/domain/orders/views'
import {
  activeDeliveryChip,
  type DeliveryDayChip,
  deliveryWindow,
} from '@/lib/order-dates'
import {
  buildOrderListQuery,
  type OrderListSearchPatch,
} from '@/lib/order-list-url'
import { SlidersHorizontal } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  type ChangeEvent,
  useCallback,
  useEffect,
  useState,
  useTransition,
} from 'react'

type OrderListPanelProps = {
  filters: OrderListFilters
  rows: OrderListRow[]
  today: string
}

const STATUS_OPTIONS = [
  { label: 'Todos', value: 'all' },
  { label: 'Pendientes', value: 'pending' },
  { label: 'Cotizaciones', value: 'quote' },
  { label: 'Confirmados', value: 'confirmed' },
  { label: 'Entregados', value: 'delivered' },
  { label: 'Cancelados', value: 'cancelled' },
] as const satisfies ReadonlyArray<{
  label: string
  value: OrderStatusFilter
}>

const DAY_OPTIONS = [
  { label: 'Hoy', value: 'today' },
  { label: 'Mañana', value: 'tomorrow' },
  { label: 'Esta semana', value: 'week' },
  { label: 'Todas', value: 'all' },
] as const satisfies ReadonlyArray<{
  label: string
  value: DeliveryDayChip | 'all'
}>

/**
 * Renders the orders search, quick filters, and results. Filters live in the
 * URL, so the server re-renders the list whenever they change.
 *
 * @param props - Server-parsed filters, result rows, and Mexico City today.
 * @param props.filters - Filters parsed from the current URL.
 * @param props.rows - Orders matching the filters.
 * @param props.today - Today's date in YYYY-MM-DD form.
 */
export function OrderListPanel({
  filters,
  rows,
  today,
}: OrderListPanelProps): React.JSX.Element {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [isPending, startTransition] = useTransition()
  const [searchInput, setSearchInput] = useState(filters.query)
  const [syncedQuery, setSyncedQuery] = useState(filters.query)
  const [showMoreFilters, setShowMoreFilters] = useState(false)

  const navigateTo = useCallback(
    (patch: OrderListSearchPatch): void => {
      const query = buildOrderListQuery(
        new URLSearchParams(searchParams.toString()),
        patch
      )
      const url = query ? `${pathname}?${query}` : pathname
      startTransition(() => router.replace(url, { scroll: false }))
    },
    [pathname, router, searchParams]
  )

  if (filters.query !== syncedQuery) {
    setSyncedQuery(filters.query)
    setSearchInput(filters.query)
  }

  useEffect(() => {
    const timeout = window.setTimeout(() => {
      const trimmed = searchInput.trim()
      if (trimmed === filters.query) return
      navigateTo({ q: trimmed || null })
    }, 300)
    return (): void => window.clearTimeout(timeout)
  }, [filters.query, navigateTo, searchInput])

  const dayChip = activeDeliveryChip(
    filters.deliveryFrom,
    filters.deliveryTo,
    today
  )
  const hasActiveFilters =
    filters.status !== DEFAULT_ORDER_LIST_FILTERS.status ||
    filters.channel !== null ||
    filters.deliveryFrom !== null ||
    filters.deliveryTo !== null ||
    filters.query !== '' ||
    filters.readyToStamp
  const secondaryFilterCount = [
    filters.status !== DEFAULT_ORDER_LIST_FILTERS.status,
    filters.channel !== null,
  ].filter(Boolean).length

  /**
   * Applies a quick delivery chip, or clears the delivery window for "Todas".
   *
   * @param value - Chosen chip value.
   */
  function chooseDay(value: DeliveryDayChip | 'all'): void {
    if (value === 'all') {
      navigateTo({ desde: null, hasta: null })
      return
    }
    const window = deliveryWindow(value, today)
    navigateTo({ desde: window.from, hasta: window.to })
  }

  /**
   * Updates the channel filter from the select.
   *
   * @param event - Channel select change event.
   */
  function changeChannel(event: ChangeEvent<HTMLSelectElement>): void {
    const value = event.currentTarget.value
    navigateTo({ canal: value || null })
  }

  /**
   * Resets every filter back to the default pending view.
   */
  function clearFilters(): void {
    setSearchInput('')
    startTransition(() => router.replace(pathname, { scroll: false }))
  }

  return (
    <div className="space-y-5">
      <div className="-mx-4 space-y-3 border-b border-cacao/15 bg-crema/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:sticky md:top-0 md:z-20">
        <SearchField
          id="order-search"
          label="Buscar pedidos"
          onChange={setSearchInput}
          placeholder="Buscar por número, nombre o teléfono…"
          value={searchInput}
        />

        <OptionChips
          label="Fecha de entrega"
          onChange={chooseDay}
          options={DAY_OPTIONS}
          value={dayChip === 'custom' ? null : dayChip}
        />

        {filters.readyToStamp ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-caramelo/15 px-3 py-2 text-sm text-chocolate">
            <p className="font-semibold">
              Mostrando solo pedidos listos para sellar
            </p>
            <Button
              className="min-h-11"
              onClick={() => navigateTo({ sellar: null })}
              type="button"
              variant="ghost"
            >
              Ver todos
            </Button>
          </div>
        ) : (
          <>
            <Button
              aria-controls="order-more-filters"
              aria-expanded={showMoreFilters}
              className="min-h-11 w-full justify-between md:hidden"
              onClick={() => setShowMoreFilters((current) => !current)}
              type="button"
              variant="outline"
            >
              <span className="flex items-center gap-2">
                <SlidersHorizontal aria-hidden="true" className="size-4" />
                {showMoreFilters ? 'Ocultar filtros' : 'Más filtros'}
              </span>
              {secondaryFilterCount > 0 ? (
                <span className="rounded-full bg-noche px-2 py-0.5 text-xs text-white tabular-nums">
                  {secondaryFilterCount}
                </span>
              ) : null}
            </Button>

            <div
              className={`${showMoreFilters ? 'flex' : 'hidden'} flex-wrap items-end gap-2 md:flex`}
              id="order-more-filters"
            >
              <SegmentedFilter
                label="Estado"
                onChange={(status) => navigateTo({ estado: status })}
                options={STATUS_OPTIONS}
                value={filters.status}
              />
              <label className="space-y-1">
                <span className="block text-xs font-semibold text-cacao">
                  Canal
                </span>
                <Select
                  className="h-11 min-w-44 bg-white"
                  onChange={changeChannel}
                  value={filters.channel ?? ''}
                >
                  <option value="">Todos los canales</option>
                  {ORDER_CHANNELS.map((channel: OrderChannel) => (
                    <option key={channel} value={channel}>
                      {ORDER_CHANNEL_LABELS[channel]}
                    </option>
                  ))}
                </Select>
              </label>
            </div>
          </>
        )}
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p
          aria-busy={isPending}
          aria-live="polite"
          className="text-sm text-cacao"
        >
          <span className="font-semibold text-chocolate tabular-nums">
            {rows.length}
          </span>{' '}
          {rows.length === 1 ? 'pedido' : 'pedidos'}
          {rows.length >= 300 ? ' (se muestran los 300 más recientes)' : ''}
        </p>
        {hasActiveFilters ? (
          <Button
            className="min-h-11 self-start sm:self-auto"
            onClick={clearFilters}
            type="button"
            variant="ghost"
          >
            Limpiar filtros
          </Button>
        ) : null}
      </div>

      {rows.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-cacao/30 bg-white p-8 text-center">
          <p className="font-semibold">
            {hasActiveFilters
              ? 'No encontramos pedidos con esos filtros'
              : 'Todavía no hay pedidos en esta vista'}
          </p>
          {hasActiveFilters ? (
            <>
              <p className="mt-1 text-sm text-cacao">
                Prueba con otra búsqueda o quita algún filtro.
              </p>
              <Button
                className="mt-4 min-h-11"
                onClick={clearFilters}
                type="button"
                variant="outline"
              >
                Limpiar filtros
              </Button>
            </>
          ) : null}
        </div>
      ) : (
        <div
          aria-busy={isPending}
          className="transition-opacity duration-150 aria-busy:opacity-60 md:overflow-hidden md:rounded-[24px] md:border md:border-cacao/15 md:bg-white"
        >
          <div
            aria-hidden="true"
            className="hidden border-b border-cacao/10 bg-crema/50 px-4 py-3 text-xs font-semibold tracking-wide text-cacao uppercase md:grid md:grid-cols-[120px_minmax(0,1fr)_150px_220px] md:items-center md:gap-4"
          >
            <span>Número y entrega</span>
            <span>Cliente y productos</span>
            <span>Total</span>
            <span>Estado</span>
          </div>
          <div className="space-y-3 md:space-y-0">
            {rows.map((row) => (
              <OrderResultRow key={row.id} row={row} />
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
