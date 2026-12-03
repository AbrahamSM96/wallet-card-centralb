'use client'

import { Alert } from '@/components/atoms/alert'
import { Badge } from '@/components/atoms/badge'
import { Input } from '@/components/atoms/input'
import { Label } from '@/components/atoms/label'
import { Select } from '@/components/atoms/select'
import { SubmitButton } from '@/components/atoms/submit-button'
import { CheckboxField } from '@/components/molecules/checkbox-field'
import { FormField } from '@/components/molecules/form-field'
import { ProductGradientPreview } from '@/components/molecules/product-gradient-preview'
import { TextAreaField } from '@/components/molecules/text-area-field'
import {
  MAX_PRODUCT_AMOUNT_PESOS,
  type Product,
  PRODUCT_CATEGORIES,
  PRODUCT_CATEGORY_LABELS,
  type ProductFormState,
  slugify,
} from '@/domain/catalog/product'
import { type ChangeEvent, useActionState, useState } from 'react'

export type ProductFormAction = (
  previousState: ProductFormState,
  formData: FormData
) => Promise<ProductFormState>

type ProductFormProps = {
  action: ProductFormAction
  hasRecipe?: boolean
  product?: Product
  recipeIncomplete?: boolean
  submitLabel: string
}

/**
 * Creates or edits one product with a live menu gradient preview.
 *
 * @param props - Action, existing product, and submit label.
 * @param props.action - Authenticated server action.
 * @param props.hasRecipe - Whether the cost comes from recipe rows.
 * @param props.product - Existing product when editing.
 * @param props.recipeIncomplete - Whether the recipe has rows without cost.
 * @param props.submitLabel - Submit button label.
 */
export function ProductForm({
  action,
  hasRecipe = false,
  product,
  recipeIncomplete = false,
  submitLabel,
}: ProductFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(action, {})
  const [name, setName] = useState(product?.name ?? '')
  const [productId, setProductId] = useState(product?.id ?? '')
  const [idWasEdited, setIdWasEdited] = useState(Boolean(product))
  const [emoji, setEmoji] = useState(product?.emoji ?? '🍫')
  const [fromColor, setFromColor] = useState(product?.fromColor ?? '#3d1f0d')
  const [toColor, setToColor] = useState(product?.toColor ?? '#6b3a22')

  /**
   * Suggests a slug until the administrator edits the id directly.
   *
   * @param event - Product name input event.
   */
  function changeName(event: ChangeEvent<HTMLInputElement>): void {
    const nextName = event.currentTarget.value
    setName(nextName)
    if (!idWasEdited) setProductId(slugify(nextName))
  }

  /**
   * Marks the id as manually managed after the first edit.
   *
   * @param event - Product id input event.
   */
  function changeId(event: ChangeEvent<HTMLInputElement>): void {
    setProductId(event.currentTarget.value)
    setIdWasEdited(true)
  }

  return (
    <form
      action={formAction}
      className="grid gap-6 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-7 lg:grid-cols-[minmax(0,1fr)_300px]"
    >
      <div className="grid min-w-0 gap-5 sm:grid-cols-2">
        <FormField
          id="name"
          label="Nombre"
          name="name"
          onChange={changeName}
          required
          value={name}
        />
        <div className="space-y-1.5">
          <Label htmlFor="id">ID del producto</Label>
          <Input
            className={product ? 'bg-crema/60 text-cacao' : undefined}
            id="id"
            name="id"
            onChange={changeId}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="mini-brownies-16"
            readOnly={Boolean(product)}
            required
            value={productId}
          />
          <p className="text-xs text-cacao">
            {product
              ? 'El ID no cambia después de crear el producto.'
              : 'Sugerido desde el nombre. Solo minúsculas, números y guiones.'}
          </p>
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="category">Categoría</Label>
          <Select
            defaultValue={product?.category ?? 'brownies'}
            id="category"
            name="category"
            required
          >
            {PRODUCT_CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {PRODUCT_CATEGORY_LABELS[category]}
              </option>
            ))}
          </Select>
        </div>
        <FormField
          defaultValue={product?.sortOrder ?? 0}
          id="sortOrder"
          label="Orden en el menú"
          min={0}
          name="sortOrder"
          required
          type="number"
        />
        <div className="sm:col-span-2">
          <TextAreaField
            defaultValue={product?.description}
            id="description"
            label="Descripción"
            name="description"
          />
        </div>
        <FormField
          defaultValue={centsToInput(product?.priceCents ?? 0)}
          id="price"
          label="Precio en pesos"
          max={MAX_PRODUCT_AMOUNT_PESOS}
          min={0}
          name="price"
          required
          step="0.01"
          type="number"
        />
        <div className="space-y-1.5">
          <Label htmlFor="cost">Costo en pesos (opcional)</Label>
          <Input
            className={hasRecipe ? 'bg-crema/60 text-cacao' : undefined}
            disabled={hasRecipe}
            id="cost"
            max={MAX_PRODUCT_AMOUNT_PESOS}
            min={0}
            name={hasRecipe ? undefined : 'cost'}
            step="0.01"
            type="number"
            defaultValue={
              product?.costCents === null || product?.costCents === undefined
                ? ''
                : centsToInput(product.costCents)
            }
          />
          {hasRecipe ? (
            <>
              <input
                name="cost"
                type="hidden"
                value={
                  product?.costCents === null ||
                  product?.costCents === undefined
                    ? ''
                    : centsToInput(product.costCents)
                }
              />
              <p className="flex flex-wrap items-center gap-2 text-xs text-cacao">
                Se calcula con la receta.
                {recipeIncomplete ? (
                  <Badge tone="red">Receta incompleta</Badge>
                ) : null}
              </p>
            </>
          ) : null}
        </div>
        <FormField
          id="emoji"
          label="Emoji"
          maxLength={32}
          name="emoji"
          onChange={(event) => setEmoji(event.currentTarget.value)}
          value={emoji}
        />
        <div className="space-y-1.5">
          <Label htmlFor="fromColor">Color inicial</Label>
          <Input
            className="h-10 p-1"
            id="fromColor"
            name="fromColor"
            onChange={(event) => setFromColor(event.currentTarget.value)}
            type="color"
            value={fromColor}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="toColor">Color final</Label>
          <Input
            className="h-10 p-1"
            id="toColor"
            name="toColor"
            onChange={(event) => setToColor(event.currentTarget.value)}
            type="color"
            value={toColor}
          />
        </div>
        <div className="space-y-4 sm:col-span-2">
          <CheckboxField
            defaultChecked={product?.active ?? true}
            description="Al desactivarlo deja de aparecer en el menú público."
            id="active"
            label="Activo"
            name="active"
          />
          <CheckboxField
            defaultChecked={product?.featured ?? false}
            description="Se muestra como destacado en el menú."
            id="featured"
            label="Destacado"
            name="featured"
          />
        </div>
        {state.error ? (
          <div className="sm:col-span-2">
            <Alert tone="error">{state.error}</Alert>
          </div>
        ) : null}
        <div className="sm:col-span-2">
          <SubmitButton pendingLabel="Guardando producto…">
            {submitLabel}
          </SubmitButton>
        </div>
      </div>
      <aside className="space-y-3">
        <p className="text-sm font-semibold text-cacao">
          Vista previa del menú
        </p>
        <ProductGradientPreview
          emoji={emoji}
          fromColor={fromColor}
          name={name}
          toColor={toColor}
        />
      </aside>
    </form>
  )
}

/**
 * Formats integer cents as an editable decimal pesos value.
 *
 * @param cents - Amount in integer cents.
 */
function centsToInput(cents: number): string {
  return cents % 100 === 0 ? String(cents / 100) : (cents / 100).toFixed(2)
}
