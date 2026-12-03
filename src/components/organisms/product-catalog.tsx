'use client'

import { Button } from '@/components/atoms/button'
import { Select } from '@/components/atoms/select'
import { FilterChip } from '@/components/molecules/filter-chip'
import { FilterToggle } from '@/components/molecules/filter-toggle'
import { ProductResultRow } from '@/components/molecules/product-result-row'
import { QuickFilter } from '@/components/molecules/quick-filter'
import { SearchField } from '@/components/molecules/search-field'
import { SegmentedFilter } from '@/components/molecules/segmented-filter'
import {
  PRODUCT_CATEGORIES,
  PRODUCT_CATEGORY_LABELS,
} from '@/domain/catalog/product'
import {
  areProductFiltersEqual,
  DEFAULT_PRODUCT_FILTERS,
  filterProductEntries,
  getProductCategoryCounts,
  getProductQuickCounts,
  hasActiveProductFilters,
  type ProductCategoryFilter,
  type ProductCostFilter,
  type ProductFilterEntry,
  type ProductFilters,
  productFiltersFromSearchParams,
  productFiltersToSearchParams,
  type ProductSortOrder,
  type ProductStateFilter,
} from '@/domain/catalog/product-filters'
import { SlidersHorizontal } from 'lucide-react'
import { usePathname, useRouter, useSearchParams } from 'next/navigation'
import {
  type ChangeEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from 'react'

type ProductCatalogProps = {
  entries: ProductFilterEntry[]
  initialFilters: ProductFilters
}

const STATE_OPTIONS = [
  { label: 'Activos', value: 'active' },
  { label: 'Inactivos', value: 'inactive' },
  { label: 'Todos', value: 'all' },
] as const satisfies ReadonlyArray<{
  label: string
  value: ProductStateFilter
}>

const SORT_OPTIONS = [
  { label: 'Orden del menú', value: 'menu' },
  { label: 'Nombre A–Z', value: 'name' },
  { label: 'Precio ↑', value: 'price-asc' },
  { label: 'Precio ↓', value: 'price-desc' },
  { label: 'Margen ↑', value: 'margin-asc' },
  { label: 'Margen ↓', value: 'margin-desc' },
] as const satisfies ReadonlyArray<{
  label: string
  value: ProductSortOrder
}>

const COST_OPTIONS = [
  { label: 'Todos', value: 'all' },
  { label: 'Con receta', value: 'recipe' },
  { label: 'Costo manual', value: 'manual' },
  { label: 'Sin costo', value: 'missing' },
  { label: 'Receta incompleta', value: 'incomplete' },
] as const satisfies ReadonlyArray<{
  label: string
  value: ProductCostFilter
}>

/**
 * Renders the client-side product search, filters, counts, and results.
 *
 * @param props - Catalog entries and initial URL filters.
 * @param props.entries - Products with their calculated costs.
 * @param props.initialFilters - Validated filters from the server URL.
 */
export function ProductCatalog({
  entries,
  initialFilters,
}: ProductCatalogProps): React.JSX.Element {
  const pathname = usePathname()
  const router = useRouter()
  const searchParams = useSearchParams()
  const [filters, setFilters] = useState(initialFilters)
  const [searchInput, setSearchInput] = useState(initialFilters.q)
  const [isPending, startTransition] = useTransition()
  const [showMoreFilters, setShowMoreFilters] = useState(false)
  const filtersRef = useRef(filters)

  useEffect(() => {
    filtersRef.current = filters
  }, [filters])

  useEffect(() => {
    const nextFilters = productFiltersFromSearchParams(searchParams)
    if (areProductFiltersEqual(nextFilters, filtersRef.current)) return

    setFilters(nextFilters)
    setSearchInput(nextFilters.q)
  }, [searchParams])

  useEffect(() => {
    const params = productFiltersToSearchParams(filters).toString()
    const nextUrl = params ? `${pathname}?${params}` : pathname
    const currentUrl =
      searchParams.size > 0
        ? `${pathname}?${searchParams.toString()}`
        : pathname

    if (nextUrl === currentUrl) return

    const timeout = window.setTimeout(() => {
      startTransition(() => router.replace(nextUrl, { scroll: false }))
    }, 200)

    return (): void => window.clearTimeout(timeout)
  }, [filters, pathname, router, searchParams, startTransition])

  const filteredEntries = useMemo(
    () => filterProductEntries(entries, filters),
    [entries, filters]
  )
  const categoryCounts = useMemo(
    () => getProductCategoryCounts(entries, filters),
    [entries, filters]
  )
  const quickCounts = useMemo(
    () => getProductQuickCounts(entries, filters),
    [entries, filters]
  )
  const hasActiveFilters = hasActiveProductFilters(filters)
  const secondaryFilterCount = [
    filters.state !== DEFAULT_PRODUCT_FILTERS.state,
    filters.cost !== DEFAULT_PRODUCT_FILTERS.cost,
    filters.lowMargin,
    filters.featured,
    filters.order !== DEFAULT_PRODUCT_FILTERS.order,
  ].filter(Boolean).length
  const shouldGroup = filters.q.trim() === '' && filters.order === 'menu'

  const categoryOptions: Array<{
    count: number
    label: string
    value: ProductCategoryFilter
  }> = [
    { count: categoryCounts.all, label: 'Todos', value: 'all' },
    ...PRODUCT_CATEGORIES.map((category) => ({
      count: categoryCounts[category],
      label: PRODUCT_CATEGORY_LABELS[category],
      value: category,
    })),
  ]

  const groupedEntries = shouldGroup
    ? PRODUCT_CATEGORIES.map((category) => ({
        category,
        entries: filteredEntries.filter(
          (entry) => entry.product.category === category
        ),
      })).filter((group) => group.entries.length > 0)
    : null

  /**
   * Updates the search text and filters immediately.
   *
   * @param value - Next search text.
   */
  function changeSearch(value: string): void {
    setSearchInput(value)
    setFilters((current) => ({ ...current, q: value }))
  }

  /**
   * Resets every filter and sort back to the default catalog view.
   */
  function clearFilters(): void {
    setSearchInput('')
    setFilters(DEFAULT_PRODUCT_FILTERS)
  }

  /**
   * Applies one quick filter shortcut.
   *
   * @param kind - Missing cost, incomplete recipe, or low margin.
   */
  function applyQuickFilter(
    kind: 'incomplete' | 'lowMargin' | 'missing'
  ): void {
    if (kind === 'lowMargin') {
      setFilters((current) => ({
        ...current,
        cost: 'all',
        lowMargin: true,
      }))
      return
    }

    setFilters((current) => ({
      ...current,
      cost: kind,
      lowMargin: false,
    }))
  }

  return (
    <div className="space-y-5">
      <div className="-mx-4 space-y-3 border-b border-cacao/15 bg-crema/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 md:sticky md:top-0 md:z-20">
        <SearchField
          id="product-search"
          label="Buscar productos"
          onChange={changeSearch}
          placeholder="Buscar por nombre o ID…"
          value={searchInput}
        />

        <fieldset className="min-w-0 border-0 p-0">
          <legend className="sr-only">Categorías</legend>
          <div className="flex gap-2 overflow-x-auto pb-1">
            {categoryOptions.map((option) => (
              <FilterChip
                count={option.count}
                key={option.value}
                label={option.label}
                onClick={() =>
                  setFilters((current) => ({
                    ...current,
                    category: option.value,
                  }))
                }
                pressed={filters.category === option.value}
              />
            ))}
          </div>
        </fieldset>

        <Button
          aria-controls="product-more-filters"
          aria-expanded={showMoreFilters}
          className="min-h-11 w-full justify-between md:hidden"
          onClick={() => setShowMoreFilters((current) => !current)}
          type="button"
          variant="outline"
        >
          <span className="flex items-center gap-2">
            <SlidersHorizontal aria-hidden="true" className="size-4" />
            {showMoreFilters ? 'Ocultar filtros' : 'Más filtros y orden'}
          </span>
          {secondaryFilterCount > 0 ? (
            <span className="rounded-full bg-noche px-2 py-0.5 text-xs text-white tabular-nums">
              {secondaryFilterCount}
            </span>
          ) : null}
        </Button>

        <div
          className={`${showMoreFilters ? 'flex' : 'hidden'} flex-wrap items-end gap-2 md:flex`}
          id="product-more-filters"
        >
          <SegmentedFilter
            label="Estado"
            onChange={(state) =>
              setFilters((current) => ({ ...current, state }))
            }
            options={STATE_OPTIONS}
            value={filters.state}
          />

          <label className="space-y-1">
            <span className="block text-xs font-semibold text-cacao">
              Costo
            </span>
            <Select
              className="h-11 min-w-36 bg-white"
              onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                setFilters((current) => ({
                  ...current,
                  cost: event.currentTarget.value as ProductCostFilter,
                }))
              }
              value={filters.cost}
            >
              {COST_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </label>

          <FilterToggle
            checked={filters.lowMargin}
            label="Margen bajo"
            onChange={(lowMargin) =>
              setFilters((current) => ({ ...current, lowMargin }))
            }
          />
          <FilterToggle
            checked={filters.featured}
            label="Destacados"
            onChange={(featured) =>
              setFilters((current) => ({ ...current, featured }))
            }
          />

          <label className="ml-auto space-y-1">
            <span className="block text-xs font-semibold text-cacao">
              Ordenar
            </span>
            <Select
              className="h-11 min-w-44 bg-white"
              onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                setFilters((current) => ({
                  ...current,
                  order: event.currentTarget.value as ProductSortOrder,
                }))
              }
              value={filters.order}
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </label>
        </div>
      </div>

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <p
          aria-busy={isPending}
          aria-live="polite"
          className="text-sm text-cacao"
        >
          <span className="font-semibold text-chocolate">
            {filteredEntries.length}
          </span>{' '}
          de {entries.length} productos
        </p>

        <div className="flex flex-wrap items-center gap-1">
          {quickCounts.missing > 0 && filters.cost !== 'missing' ? (
            <QuickFilter
              label={`${quickCounts.missing} sin costo`}
              onClick={() => applyQuickFilter('missing')}
            />
          ) : null}
          {quickCounts.lowMargin > 0 && !filters.lowMargin ? (
            <QuickFilter
              label={`${quickCounts.lowMargin} con margen bajo`}
              onClick={() => applyQuickFilter('lowMargin')}
            />
          ) : null}
          {quickCounts.incomplete > 0 && filters.cost !== 'incomplete' ? (
            <QuickFilter
              label={`${quickCounts.incomplete} con receta incompleta`}
              onClick={() => applyQuickFilter('incomplete')}
            />
          ) : null}
          {hasActiveFilters ? (
            <Button
              className="min-h-11"
              onClick={clearFilters}
              type="button"
              variant="ghost"
            >
              Limpiar filtros
            </Button>
          ) : null}
        </div>
      </div>

      {filteredEntries.length === 0 ? (
        <div className="rounded-[24px] border border-dashed border-cacao/30 bg-white p-8 text-center">
          <p className="font-semibold">
            No encontramos productos con esos filtros
          </p>
          <p className="mt-1 text-sm text-cacao">
            Prueba con otra búsqueda o vuelve a la lista completa.
          </p>
          <Button
            className="mt-4 min-h-11"
            onClick={clearFilters}
            type="button"
            variant="outline"
          >
            Limpiar filtros
          </Button>
        </div>
      ) : (
        <div
          aria-busy={isPending}
          className="md:overflow-hidden md:rounded-[24px] md:border md:border-cacao/15 md:bg-white"
        >
          <div className="hidden border-b border-cacao/10 bg-crema/50 px-4 py-3 text-xs font-semibold tracking-wide text-cacao uppercase md:grid md:grid-cols-[minmax(0,1fr)_90px_150px_110px_140px] md:items-center md:gap-4">
            <span>Producto</span>
            <span>Precio</span>
            <span>Costo</span>
            <span>Margen</span>
            <span>Estado</span>
          </div>

          {groupedEntries ? (
            groupedEntries.map((group) => (
              <section className="space-y-3 md:space-y-0" key={group.category}>
                <div className="flex items-center justify-between gap-3 md:border-b md:border-cacao/10 md:bg-crema/40 md:px-4 md:py-3">
                  <h2 className="text-sm font-semibold md:text-base">
                    {PRODUCT_CATEGORY_LABELS[group.category]}
                  </h2>
                  <span className="text-xs text-cacao">
                    {group.entries.length}{' '}
                    {group.entries.length === 1 ? 'producto' : 'productos'}
                  </span>
                </div>
                <div className="space-y-3 md:space-y-0">
                  {group.entries.map((entry) => (
                    <ProductResultRow entry={entry} key={entry.product.id} />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="space-y-3 md:space-y-0">
              {filteredEntries.map((entry) => (
                <ProductResultRow entry={entry} key={entry.product.id} />
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  )
}
