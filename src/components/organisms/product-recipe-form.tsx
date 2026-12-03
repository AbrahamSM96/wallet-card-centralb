'use client'

import { Alert } from '@/components/atoms/alert'
import { Badge } from '@/components/atoms/badge'
import { Button } from '@/components/atoms/button'
import { Label } from '@/components/atoms/label'
import { Select } from '@/components/atoms/select'
import { SubmitButton } from '@/components/atoms/submit-button'
import { CostSummary } from '@/components/molecules/cost-summary'
import { FormField } from '@/components/molecules/form-field'
import { marginPercent } from '@/domain/catalog/product'
import type { BaseUnit } from '@/domain/costing/types'
import { formatPesos, formatPesosPrecise } from '@/lib/money'
import {
  type ChangeEvent,
  useActionState,
  useMemo,
  useRef,
  useState,
} from 'react'

export type ProductRecipeFormAction = (
  previousState: { error?: string; success?: string },
  formData: FormData
) => Promise<{ error?: string; success?: string }>

export type RecipeSupplyOption = {
  active: boolean
  baseUnit: BaseUnit
  id: string
  incomplete: boolean
  name: string
  unitCostCents: number
}

export type RecipePreparationOption = {
  active: boolean
  empty: boolean
  id: string
  inactiveIngredients: boolean
  incomplete: boolean
  name: string
  unitCostCents: number
  yieldLabel: string
}

type RecipeRow = {
  key: number
  kind: 'preparation' | 'supply'
  quantity: string
  referenceId: string
}

type ProductRecipeFormProps = {
  action: ProductRecipeFormAction
  initialItems: Array<{
    kind: 'preparation' | 'supply'
    quantity: number
    referenceId: string
  }>
  manualCostCents: number | null
  minMarginPercent: number
  overheadPercent: number
  preparations: RecipePreparationOption[]
  priceCents: number
  productId: string
  supplies: RecipeSupplyOption[]
}

type PreviewLine = {
  inactive: boolean
  incomplete: boolean
  key: number
  lineCostCents: number
  name: string
  quantity: number
  unit: string
  unitCostCents: number
}

/**
 * Edits a product recipe with a live cost, profit, and margin preview.
 *
 * @param props - Product price, recipe rows, and available costed options.
 * @param props.action - Authenticated recipe mutation.
 * @param props.initialItems - Existing recipe rows.
 * @param props.manualCostCents - Fallback cost when no recipe exists.
 * @param props.minMarginPercent - Configured minimum margin.
 * @param props.overheadPercent - Configured indirect-cost percentage.
 * @param props.preparations - Preparations with current yield-unit costs.
 * @param props.priceCents - Product selling price.
 * @param props.productId - Product slug being edited.
 * @param props.supplies - Supplies with current base-unit costs.
 */
export function ProductRecipeForm({
  action,
  initialItems,
  manualCostCents,
  minMarginPercent,
  overheadPercent,
  preparations,
  priceCents,
  productId,
  supplies,
}: ProductRecipeFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(action, {})
  const nextKey = useRef(initialItems.length)
  const [rows, setRows] = useState<RecipeRow[]>(() =>
    initialItems.map((item, index) => ({
      key: index,
      kind: item.kind,
      quantity: String(item.quantity),
      referenceId: item.referenceId,
    }))
  )
  const suppliesById = useMemo(
    () => new Map(supplies.map((supply) => [supply.id, supply])),
    [supplies]
  )
  const preparationsById = useMemo(
    () => new Map(preparations.map((item) => [item.id, item])),
    [preparations]
  )
  const previewLines: PreviewLine[] = rows.flatMap((row) => {
    const quantity = Number(row.quantity)
    if (!Number.isFinite(quantity) || quantity <= 0 || row.referenceId === '') {
      return []
    }

    if (row.kind === 'supply') {
      const supply = suppliesById.get(row.referenceId)
      if (!supply) return []
      return [
        {
          inactive: !supply.active,
          incomplete: supply.incomplete,
          key: row.key,
          lineCostCents: quantity * supply.unitCostCents,
          name: supply.name,
          quantity,
          unit: supply.baseUnit,
          unitCostCents: supply.unitCostCents,
        },
      ]
    }

    const preparation = preparationsById.get(row.referenceId)
    if (!preparation) return []
    return [
      {
        inactive: !preparation.active || preparation.inactiveIngredients,
        incomplete: preparation.incomplete,
        key: row.key,
        lineCostCents: quantity * preparation.unitCostCents,
        name: preparation.name,
        quantity,
        unit: preparation.yieldLabel,
        unitCostCents: preparation.unitCostCents,
      },
    ]
  })
  const recipeTotalCents = previewLines.reduce(
    (total, line) => total + line.lineCostCents,
    0
  )
  const calculatedCostCents =
    rows.length > 0
      ? Math.round(recipeTotalCents * (1 + overheadPercent / 100))
      : null
  const costCents = calculatedCostCents ?? manualCostCents
  const margin =
    costCents === null ? null : marginPercent(priceCents, costCents)
  const lowMargin = margin !== null && margin < minMarginPercent
  const profitCents = costCents === null ? null : priceCents - costCents
  const hasIncompleteRow = rows.some(
    (row) => row.referenceId === '' || !(Number(row.quantity) > 0)
  )
  const recipeIncomplete =
    rows.length > 0 &&
    (hasIncompleteRow ||
      previewLines.length !== rows.length ||
      previewLines.some((line) => line.incomplete))
  const optionCount = supplies.length + preparations.length

  /**
   * Appends a row using the first unused option.
   */
  function addRow(): void {
    const usedSupplies = new Set(
      rows.filter((row) => row.kind === 'supply').map((row) => row.referenceId)
    )
    const usedPreparations = new Set(
      rows
        .filter((row) => row.kind === 'preparation')
        .map((row) => row.referenceId)
    )
    const supply = supplies.find((option) => !usedSupplies.has(option.id))
    const preparation = preparations.find(
      (option) => !usedPreparations.has(option.id)
    )
    const kind = supply ? 'supply' : preparation ? 'preparation' : null
    if (!kind) return

    setRows((current) => [
      ...current,
      {
        key: nextKey.current,
        kind,
        quantity: '',
        referenceId:
          kind === 'supply' ? (supply?.id ?? '') : (preparation?.id ?? ''),
      },
    ])
    nextKey.current += 1
  }

  /**
   * Removes one recipe row.
   *
   * @param key - Row key.
   */
  function removeRow(key: number): void {
    setRows((current) => current.filter((row) => row.key !== key))
  }

  /**
   * Changes the row kind and selects its first unused option.
   *
   * @param key - Row key.
   * @param kind - Selected recipe source kind.
   */
  function changeKind(key: number, kind: 'preparation' | 'supply'): void {
    const used = new Set(
      rows
        .filter((row) => row.key !== key && row.kind === kind)
        .map((row) => row.referenceId)
    )
    const nextReferenceId =
      kind === 'supply'
        ? (supplies.find((option) => !used.has(option.id))?.id ?? '')
        : (preparations.find((option) => !used.has(option.id))?.id ?? '')

    setRows((current) =>
      current.map((row) =>
        row.key === key ? { ...row, kind, referenceId: nextReferenceId } : row
      )
    )
  }

  /**
   * Updates one row quantity.
   *
   * @param key - Row key.
   * @param quantity - Raw quantity input.
   */
  function changeQuantity(key: number, quantity: string): void {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, quantity } : row))
    )
  }

  /**
   * Updates one row reference.
   *
   * @param key - Row key.
   * @param referenceId - Selected supply or preparation identifier.
   */
  function changeReference(key: number, referenceId: string): void {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, referenceId } : row))
    )
  }

  return (
    <form
      action={formAction}
      className="grid gap-5 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-7"
    >
      <input name="productId" type="hidden" value={productId} />
      <div>
        <h2 className="text-lg font-semibold">Receta y costo</h2>
        <p className="mt-1 text-sm text-cacao">
          {rows.length > 0
            ? 'La receta reemplaza el costo manual. Los cambios de precio se reflejan al guardar cada insumo.'
            : 'Sin receta: el producto usa el costo manual. Agrega renglones para calcularlo automáticamente.'}
        </p>
      </div>

      {optionCount === 0 ? (
        <Alert tone="error">
          Captura insumos o preparaciones antes de asignar una receta.
        </Alert>
      ) : null}

      {rows.length === 0 ? (
        <p className="rounded-xl border border-dashed border-cacao/30 p-4 text-sm text-cacao">
          {manualCostCents === null
            ? 'Este producto no tiene costo manual ni receta.'
            : `Costo manual actual: ${formatPesos(manualCostCents)}.`}
        </p>
      ) : (
        <div className="space-y-2">
          {rows.map((row) => {
            const isSupply = row.kind === 'supply'
            const supply = suppliesById.get(row.referenceId)
            const preparation = preparationsById.get(row.referenceId)
            const unit = isSupply
              ? (supply?.baseUnit ?? 'base')
              : (preparation?.yieldLabel ?? 'unidad')
            const unitCostCents = isSupply
              ? supply?.unitCostCents
              : preparation?.unitCostCents
            const quantity = Number(row.quantity)
            const lineCost =
              unitCostCents !== undefined &&
              Number.isFinite(quantity) &&
              quantity > 0
                ? quantity * unitCostCents
                : null
            const usedSupplies = new Set(
              rows
                .filter(
                  (candidate) =>
                    candidate.key !== row.key && candidate.kind === 'supply'
                )
                .map((candidate) => candidate.referenceId)
            )
            const usedPreparations = new Set(
              rows
                .filter(
                  (candidate) =>
                    candidate.key !== row.key &&
                    candidate.kind === 'preparation'
                )
                .map((candidate) => candidate.referenceId)
            )

            return (
              <div
                className="grid items-end gap-2 rounded-xl border border-cacao/15 p-3 sm:grid-cols-[130px_minmax(0,1fr)_140px_110px_auto]"
                key={row.key}
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`recipe-kind-${row.key}`}>Tipo</Label>
                  <Select
                    id={`recipe-kind-${row.key}`}
                    name="recipeKind"
                    onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                      changeKind(
                        row.key,
                        event.currentTarget.value as 'preparation' | 'supply'
                      )
                    }
                    value={row.kind}
                  >
                    <option disabled={supplies.length === 0} value="supply">
                      Insumo
                    </option>
                    <option
                      disabled={preparations.length === 0}
                      value="preparation"
                    >
                      Preparación
                    </option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor={`recipe-id-${row.key}`}>Concepto</Label>
                  <Select
                    id={`recipe-id-${row.key}`}
                    name="recipeId"
                    onChange={(event) =>
                      changeReference(row.key, event.currentTarget.value)
                    }
                    value={row.referenceId}
                  >
                    {isSupply
                      ? supplies.map((option) => (
                          <option
                            disabled={usedSupplies.has(option.id)}
                            key={option.id}
                            value={option.id}
                          >
                            {option.name}
                            {option.incomplete ? ' (sin precio)' : ''}
                            {option.active ? '' : ' (inactivo)'}
                          </option>
                        ))
                      : preparations.map((option) => (
                          <option
                            disabled={usedPreparations.has(option.id)}
                            key={option.id}
                            value={option.id}
                          >
                            {option.name}
                            {option.empty
                              ? ' (sin insumos)'
                              : option.incomplete
                                ? ' (costo incompleto)'
                                : ''}
                            {option.active && !option.inactiveIngredients
                              ? ''
                              : ' (inactivo)'}
                          </option>
                        ))}
                  </Select>
                </div>
                <FormField
                  id={`recipe-quantity-${row.key}`}
                  label={`Cantidad (${unit})`}
                  min={0.001}
                  name="recipeQuantity"
                  onChange={(event) =>
                    changeQuantity(row.key, event.currentTarget.value)
                  }
                  required
                  step="0.001"
                  type="number"
                  value={row.quantity}
                />
                <div className="pb-2 text-sm">
                  <span className="text-cacao">Costo: </span>
                  <span className="font-semibold">
                    {lineCost === null ? '—' : formatPesosPrecise(lineCost)}
                  </span>
                </div>
                <Button
                  onClick={() => removeRow(row.key)}
                  type="button"
                  variant="ghost"
                >
                  Quitar
                </Button>
              </div>
            )
          })}
        </div>
      )}

      <div>
        <Button
          disabled={rows.length >= optionCount}
          onClick={addRow}
          type="button"
          variant="outline"
        >
          Agregar renglón
        </Button>
      </div>

      <CostSummary
        costCents={costCents}
        incomplete={recipeIncomplete}
        lowMargin={lowMargin}
        margin={margin}
        minMarginPercent={minMarginPercent}
        profitCents={profitCents}
      />

      {recipeIncomplete ? (
        <Alert tone="error">
          La receta está incompleta: un insumo no tiene precio o una preparación
          no tiene insumos. El margen no es confiable hasta completarla.
        </Alert>
      ) : null}

      <p className="text-sm text-cacao">
        {rows.length > 0
          ? `Gastos indirectos aplicados: ${overheadPercent}%.`
          : manualCostCents === null
            ? 'Captura un costo manual o crea una receta.'
            : 'La receta todavía no reemplaza el costo manual.'}
      </p>

      {previewLines.length > 0 ? (
        <div className="overflow-x-auto">
          <h3 className="font-semibold">Desglose de costo</h3>
          <table className="mt-3 w-full min-w-[520px] text-left text-sm">
            <thead className="border-b border-cacao/20 text-cacao">
              <tr>
                <th className="pb-2 font-medium">Concepto</th>
                <th className="pb-2 font-medium">Cantidad</th>
                <th className="pb-2 text-right font-medium">Costo unitario</th>
                <th className="pb-2 text-right font-medium">Importe</th>
              </tr>
            </thead>
            <tbody>
              {previewLines.map((line) => (
                <tr
                  className="border-b border-cacao/10 last:border-0"
                  key={line.key}
                >
                  <td className="py-2">
                    <span className="mr-2">{line.name}</span>
                    {line.inactive ? <Badge tone="red">Inactivo</Badge> : null}
                  </td>
                  <td className="py-2">
                    {line.quantity} {line.unit}
                  </td>
                  <td className="py-2 text-right">
                    {formatPesosPrecise(line.unitCostCents)}
                  </td>
                  <td className="py-2 text-right font-semibold">
                    {formatPesosPrecise(line.lineCostCents)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      <div>
        <SubmitButton
          disabled={hasIncompleteRow || optionCount === 0}
          pendingLabel="Guardando receta…"
        >
          Guardar receta
        </SubmitButton>
      </div>
    </form>
  )
}
