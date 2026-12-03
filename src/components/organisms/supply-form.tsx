'use client'

import { Alert } from '@/components/atoms/alert'
import { Label } from '@/components/atoms/label'
import { Select } from '@/components/atoms/select'
import { SubmitButton } from '@/components/atoms/submit-button'
import { CheckboxField } from '@/components/molecules/checkbox-field'
import { FormField } from '@/components/molecules/form-field'
import { TextAreaField } from '@/components/molecules/text-area-field'
import { MAX_PRODUCT_AMOUNT_PESOS } from '@/domain/catalog/product'
import {
  PURCHASE_UNITS_BY_BASE_UNIT,
  toBaseQuantity,
} from '@/domain/costing/costing'
import {
  BASE_UNITS,
  type BaseUnit,
  type PurchaseUnit,
  type Supply,
  SUPPLY_KINDS,
  type SupplyKind,
} from '@/domain/costing/types'
import { formatPesosPrecise } from '@/lib/money'
import { type ChangeEvent, useActionState, useState } from 'react'

export type SupplyFormAction = (
  previousState: { error?: string },
  formData: FormData
) => Promise<{ error?: string }>

type SupplyFormProps = {
  action: SupplyFormAction
  supply?: Supply
  submitLabel: string
}

const KIND_LABELS: Record<SupplyKind, string> = {
  decoration: 'Decoración',
  ingredient: 'Ingrediente',
  other: 'Otro',
  packaging: 'Empaque',
}

const BASE_UNIT_LABELS: Record<BaseUnit, string> = {
  g: 'Gramos (g)',
  ml: 'Mililitros (ml)',
  pc: 'Piezas (pc)',
}

const PURCHASE_UNIT_LABELS: Record<PurchaseUnit, string> = {
  g: 'Gramos (g)',
  kg: 'Kilogramos (kg)',
  l: 'Litros (l)',
  ml: 'Mililitros (ml)',
  pc: 'Piezas (pc)',
}

/**
 * Creates or edits a purchased supply with a live unit-cost preview.
 *
 * @param props - Action, optional supply, and submit label.
 * @param props.action - Authenticated supply mutation.
 * @param props.supply - Existing supply when editing.
 * @param props.submitLabel - Submit button label.
 */
export function SupplyForm({
  action,
  submitLabel,
  supply,
}: SupplyFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(action, {})
  const [baseUnit, setBaseUnit] = useState<BaseUnit>(supply?.baseUnit ?? 'g')
  const [purchaseUnit, setPurchaseUnit] = useState<PurchaseUnit>(
    supply?.purchaseUnit ?? 'kg'
  )
  const [purchasePrice, setPurchasePrice] = useState(
    supply ? centsToInput(supply.purchasePriceCents) : ''
  )
  const [purchaseQuantity, setPurchaseQuantity] = useState(
    supply ? String(supply.purchaseQuantity) : '1'
  )

  const unitCost = unitCostPreview(
    purchaseUnit,
    purchasePrice,
    purchaseQuantity
  )

  /**
   * Keeps the purchase unit compatible with the selected base unit.
   *
   * @param event - Base unit select event.
   */
  function changeBaseUnit(event: ChangeEvent<HTMLSelectElement>): void {
    const next = event.currentTarget.value as BaseUnit
    setBaseUnit(next)
    setPurchaseUnit(PURCHASE_UNITS_BY_BASE_UNIT[next][0] ?? 'pc')
  }

  return (
    <form
      action={formAction}
      className="grid gap-5 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-7"
    >
      {supply ? <input name="id" type="hidden" value={supply.id} /> : null}
      <FormField
        defaultValue={supply?.name}
        id="name"
        label="Nombre"
        name="name"
        required
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="kind">Tipo</Label>
          <Select
            defaultValue={supply?.kind ?? 'ingredient'}
            id="kind"
            name="kind"
          >
            {SUPPLY_KINDS.map((kind) => (
              <option key={kind} value={kind}>
                {KIND_LABELS[kind]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="baseUnit">Unidad base</Label>
          <Select
            id="baseUnit"
            name="baseUnit"
            onChange={changeBaseUnit}
            value={baseUnit}
          >
            {BASE_UNITS.map((unit) => (
              <option key={unit} value={unit}>
                {BASE_UNIT_LABELS[unit]}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="purchaseUnit">Unidad de compra</Label>
          <Select
            id="purchaseUnit"
            name="purchaseUnit"
            onChange={(event) =>
              setPurchaseUnit(event.currentTarget.value as PurchaseUnit)
            }
            value={purchaseUnit}
          >
            {PURCHASE_UNITS_BY_BASE_UNIT[baseUnit].map((unit) => (
              <option key={unit} value={unit}>
                {PURCHASE_UNIT_LABELS[unit]}
              </option>
            ))}
          </Select>
        </div>
        <FormField
          id="purchaseQuantity"
          label="Cantidad comprada"
          max={999999999}
          min={0.001}
          name="purchaseQuantity"
          onChange={(event) => setPurchaseQuantity(event.currentTarget.value)}
          required
          step="0.001"
          type="number"
          value={purchaseQuantity}
        />
        <FormField
          id="purchasePrice"
          label="Precio de compra en pesos"
          max={MAX_PRODUCT_AMOUNT_PESOS}
          min={0}
          name="purchasePrice"
          onChange={(event) => setPurchasePrice(event.currentTarget.value)}
          required
          step="0.01"
          type="number"
          value={purchasePrice}
        />
        <div className="flex items-end rounded-xl border border-caramelo/40 bg-caramelo/15 px-4 py-3 text-sm">
          <p>
            <span className="text-cacao">Costo por unidad base: </span>
            <span className="font-semibold">
              {unitCost === null
                ? '—'
                : `${formatPesosPrecise(unitCost)} / ${baseUnit}`}
            </span>
          </p>
        </div>
      </div>
      <TextAreaField
        defaultValue={supply?.notes ?? ''}
        id="notes"
        label="Notas (opcional)"
        name="notes"
      />
      <CheckboxField
        defaultChecked={supply?.active ?? true}
        description="Los insumos inactivos siguen costeando las recetas existentes."
        id="active"
        label="Activo"
        name="active"
      />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <div>
        <SubmitButton pendingLabel="Guardando insumo…">
          {submitLabel}
        </SubmitButton>
      </div>
    </form>
  )
}

/**
 * Calculates a live unit cost from raw form values.
 *
 * @param purchaseUnit - Selected purchase unit.
 * @param price - Raw purchase price in pesos.
 * @param quantity - Raw purchase quantity.
 */
function unitCostPreview(
  purchaseUnit: PurchaseUnit,
  price: string,
  quantity: string
): number | null {
  const priceCents = Number(price) * 100
  const amount = Number(quantity)
  if (!Number.isFinite(priceCents) || !Number.isFinite(amount) || amount <= 0) {
    return null
  }

  return priceCents / toBaseQuantity(amount, purchaseUnit)
}

/**
 * Formats integer cents as an editable pesos value.
 *
 * @param cents - Amount in integer cents.
 */
function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}
