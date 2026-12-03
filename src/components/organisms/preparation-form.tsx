'use client'

import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { Label } from '@/components/atoms/label'
import { Select } from '@/components/atoms/select'
import { SubmitButton } from '@/components/atoms/submit-button'
import { CheckboxField } from '@/components/molecules/checkbox-field'
import { CostSummary } from '@/components/molecules/cost-summary'
import { FormField } from '@/components/molecules/form-field'
import { TextAreaField } from '@/components/molecules/text-area-field'
import {
  calculatePreparationCost,
  supplyUnitCostCents,
} from '@/domain/costing/costing'
import {
  BASE_UNITS,
  type BaseUnit,
  type Preparation,
  type PreparationItem,
  type Supply,
} from '@/domain/costing/types'
import { formatPesosPrecise } from '@/lib/money'
import {
  type ChangeEvent,
  useActionState,
  useMemo,
  useRef,
  useState,
} from 'react'

export type PreparationFormAction = (
  previousState: { error?: string },
  formData: FormData
) => Promise<{ error?: string }>

type PreparationFormProps = {
  action: PreparationFormAction
  preparation?: Preparation
  rows: Array<{ quantity: number; supplyId: string }>
  submitLabel: string
  supplies: Supply[]
}

type Row = {
  key: number
  quantity: string
  supplyId: string
}

const BASE_UNIT_LABELS: Record<BaseUnit, string> = {
  g: 'Gramos (g)',
  ml: 'Mililitros (ml)',
  pc: 'Piezas (pc)',
}

/**
 * Creates or edits a reusable preparation with a live cost preview.
 *
 * @param props - Action, existing preparation, supplies, and submit label.
 * @param props.action - Authenticated preparation mutation.
 * @param props.preparation - Existing preparation when editing.
 * @param props.rows - Existing preparation supply rows.
 * @param props.submitLabel - Submit button label.
 * @param props.supplies - Supplies available for the rows.
 */
export function PreparationForm({
  action,
  preparation,
  rows: initialRows,
  submitLabel,
  supplies,
}: PreparationFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(action, {})
  const nextKey = useRef(initialRows.length)
  const [rows, setRows] = useState<Row[]>(() =>
    initialRows.length > 0
      ? initialRows.map((row, index) => ({
          key: index,
          quantity: String(row.quantity),
          supplyId: row.supplyId,
        }))
      : [
          {
            key: 0,
            quantity: '',
            supplyId: supplies[0]?.id ?? '',
          },
        ]
  )
  const [yieldUnit, setYieldUnit] = useState<BaseUnit>(
    preparation?.yieldUnit ?? 'pc'
  )
  const [yieldQuantity, setYieldQuantity] = useState(
    preparation ? String(preparation.yieldQuantity) : ''
  )
  const [yieldLabel, setYieldLabel] = useState(preparation?.yieldLabel ?? '')
  const [wastePercent, setWastePercent] = useState(
    preparation ? String(preparation.wastePercent) : '0'
  )
  const suppliesById = useMemo(
    () => new Map(supplies.map((supply) => [supply.id, supply])),
    [supplies]
  )
  const previewItems: PreparationItem[] = rows.flatMap((row, index) => {
    const quantity = Number(row.quantity)
    if (!row.supplyId || !Number.isFinite(quantity) || quantity <= 0) return []
    return [
      {
        id: String(index),
        preparationId: preparation?.id ?? 'preview',
        quantity,
        supplyId: row.supplyId,
      },
    ]
  })
  const yieldAmount = Number(yieldQuantity)
  const preview = calculatePreparationCost(
    {
      active: true,
      createdAt: new Date(0),
      id: preparation?.id ?? 'preview',
      name: preparation?.name ?? 'Vista previa',
      notes: null,
      updatedAt: new Date(0),
      wastePercent: Number(wastePercent) || 0,
      yieldLabel,
      yieldQuantity: yieldAmount > 0 ? yieldAmount : 1,
      yieldUnit,
    },
    previewItems,
    suppliesById
  )
  const hasIncompleteRow = rows.some(
    (row) => row.supplyId === '' || !(Number(row.quantity) > 0)
  )

  /**
   * Updates one row quantity.
   *
   * @param key - Row key.
   * @param value - Raw quantity input.
   */
  function changeQuantity(key: number, value: string): void {
    setRows((current) =>
      current.map((row) =>
        row.key === key ? { ...row, quantity: value } : row
      )
    )
  }

  /**
   * Updates one row supply.
   *
   * @param key - Row key.
   * @param supplyId - Selected supply identifier.
   */
  function changeSupply(key: number, supplyId: string): void {
    setRows((current) =>
      current.map((row) => (row.key === key ? { ...row, supplyId } : row))
    )
  }

  /**
   * Appends an unused supply row.
   */
  function addRow(): void {
    const used = new Set(rows.map((row) => row.supplyId))
    const nextSupply = supplies.find((supply) => !used.has(supply.id))
    if (!nextSupply) return
    setRows((current) => [
      ...current,
      { key: nextKey.current, quantity: '', supplyId: nextSupply.id },
    ])
    nextKey.current += 1
  }

  /**
   * Removes one row while keeping at least one.
   *
   * @param key - Row key.
   */
  function removeRow(key: number): void {
    if (rows.length === 1) return
    setRows((current) => current.filter((row) => row.key !== key))
  }

  return (
    <form
      action={formAction}
      className="grid gap-5 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-7"
    >
      {preparation ? (
        <input name="id" type="hidden" value={preparation.id} />
      ) : null}
      <FormField
        defaultValue={preparation?.name}
        id="name"
        label="Nombre"
        name="name"
        required
      />
      <div className="grid gap-5 sm:grid-cols-3">
        <FormField
          id="yieldQuantity"
          label="Rendimiento"
          min={0.001}
          name="yieldQuantity"
          onChange={(event) => setYieldQuantity(event.currentTarget.value)}
          required
          step="0.001"
          type="number"
          value={yieldQuantity}
        />
        <div className="space-y-1.5">
          <Label htmlFor="yieldUnit">Unidad de rendimiento</Label>
          <Select
            id="yieldUnit"
            name="yieldUnit"
            onChange={(event) =>
              setYieldUnit(event.currentTarget.value as BaseUnit)
            }
            value={yieldUnit}
          >
            {BASE_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {BASE_UNIT_LABELS[unit]}
              </option>
            ))}
          </Select>
        </div>
        <FormField
          id="yieldLabel"
          label="Cómo se llama la unidad"
          name="yieldLabel"
          onChange={(event) => setYieldLabel(event.currentTarget.value)}
          placeholder="mini brownie"
          required
          value={yieldLabel}
        />
      </div>
      <FormField
        id="wastePercent"
        label="Merma (%)"
        max={90}
        min={0}
        name="wastePercent"
        onChange={(event) => setWastePercent(event.currentTarget.value)}
        required
        step="0.01"
        type="number"
        value={wastePercent}
      />
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-3">
          <h2 className="font-semibold">Insumos de la preparación</h2>
          <Button
            disabled={rows.length >= supplies.length}
            onClick={addRow}
            type="button"
            variant="outline"
          >
            Agregar insumo
          </Button>
        </div>
        {supplies.length === 0 ? (
          <Alert tone="error">
            Primero captura al menos un insumo en `/admin/insumos`.
          </Alert>
        ) : null}
        <div className="space-y-2">
          {rows.map((row) => {
            const supply = suppliesById.get(row.supplyId)
            const quantity = Number(row.quantity)
            const lineCost =
              supply && Number.isFinite(quantity) && quantity > 0
                ? quantity * supplyUnitCostCents(supply)
                : null
            const usedByOtherRows = new Set(
              rows
                .filter((candidate) => candidate.key !== row.key)
                .map((candidate) => candidate.supplyId)
            )

            return (
              <div
                className="grid items-end gap-2 rounded-xl border border-cacao/15 p-3 sm:grid-cols-[minmax(0,1fr)_140px_120px_auto]"
                key={row.key}
              >
                <div className="space-y-1.5">
                  <Label htmlFor={`supply-${row.key}`}>Insumo</Label>
                  <Select
                    id={`supply-${row.key}`}
                    name="supplyId"
                    onChange={(event: ChangeEvent<HTMLSelectElement>) =>
                      changeSupply(row.key, event.currentTarget.value)
                    }
                    value={row.supplyId}
                  >
                    {supplies.map((option) => (
                      <option
                        disabled={usedByOtherRows.has(option.id)}
                        key={option.id}
                        value={option.id}
                      >
                        {option.name}
                        {option.purchasePriceCents === 0 ? ' (sin precio)' : ''}
                        {option.active ? '' : ' (inactivo)'}
                      </option>
                    ))}
                  </Select>
                </div>
                <FormField
                  id={`quantity-${row.key}`}
                  label={`Cantidad (${supply?.baseUnit ?? 'base'})`}
                  min={0.001}
                  name="quantity"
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
                  disabled={rows.length === 1}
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
      </section>
      <CostSummary
        costCents={preview.totalCostCents}
        incomplete={preview.incomplete || hasIncompleteRow}
        incompleteLabel="Costo incompleto"
        unitCostCents={yieldAmount > 0 ? preview.unitCostCents : null}
        unitLabel={yieldLabel || 'unidad'}
      />
      <TextAreaField
        defaultValue={preparation?.notes ?? ''}
        id="notes"
        label="Notas (opcional)"
        name="notes"
      />
      <CheckboxField
        defaultChecked={preparation?.active ?? true}
        description="Las preparaciones inactivas siguen costeando recetas existentes."
        id="active"
        label="Activa"
        name="active"
      />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <div>
        <SubmitButton
          disabled={supplies.length === 0 || hasIncompleteRow}
          pendingLabel="Guardando preparación…"
        >
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  )
}
