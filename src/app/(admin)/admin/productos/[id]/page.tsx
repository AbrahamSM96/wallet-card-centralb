import {
  saveProductRecipeAction,
  updateProductAction,
} from '@/app/(admin)/admin/productos/actions'
import { ProductRecipeForm } from '@/components/organisms/product-recipe-form'
import { ProductFormTemplate } from '@/components/templates/product-form-template'
import { productIdSchema } from '@/domain/catalog/product'
import { supplyUnitCostCents } from '@/domain/costing/costing'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  buildCostingIndex,
  loadCostingDataset,
  resolvePreparationCost,
  resolveProductCost,
} from '@/infrastructure/db/costing'
import { getProductById } from '@/infrastructure/db/products'
import { notFound } from 'next/navigation'

type EditProductPageProps = {
  params: Promise<{ id: string }>
}

/**
 * Renders the edit form for one catalog product.
 *
 * @param props - Dynamic route properties.
 * @param props.params - Untrusted product slug.
 */
export default async function EditProductPage({
  params,
}: EditProductPageProps): Promise<React.JSX.Element> {
  await requireAdmin()
  const { id } = await params
  const parsed = productIdSchema.safeParse(id)
  if (!parsed.success) notFound()

  const product = await getProductById(parsed.data)
  if (!product) notFound()

  const dataset = await loadCostingDataset()
  const index = buildCostingIndex(dataset)
  const recipeItems = dataset.productRecipeItems.filter(
    (item) => item.productId === product.id
  )
  const productCost = resolveProductCost(product, dataset, index)

  const supplies = dataset.supplies.map((supply) => ({
    active: supply.active,
    baseUnit: supply.baseUnit,
    id: supply.id,
    incomplete: supply.purchasePriceCents === 0,
    name: supply.name,
    unitCostCents: supplyUnitCostCents(supply),
  }))
  const preparations = dataset.preparations.map((preparation) => {
    const cost = resolvePreparationCost(preparation, dataset, index)
    return {
      active: preparation.active,
      empty: cost.lines.length === 0,
      id: preparation.id,
      inactiveIngredients: cost.lines.some((line) => !line.supplyActive),
      incomplete: cost.incomplete,
      name: preparation.name,
      unitCostCents: cost.unitCostCents,
      yieldLabel: preparation.yieldLabel,
    }
  })

  return (
    <ProductFormTemplate
      action={updateProductAction}
      hasRecipe={recipeItems.length > 0}
      product={product}
      recipeIncomplete={productCost.incomplete}
      recipe={
        <ProductRecipeForm
          action={saveProductRecipeAction}
          initialItems={recipeItems.map((item) => ({
            kind: item.supplyId ? 'supply' : 'preparation',
            quantity: item.quantity,
            referenceId: item.supplyId ?? item.preparationId ?? '',
          }))}
          manualCostCents={product.costCents}
          minMarginPercent={dataset.settings.minMarginPercent}
          overheadPercent={dataset.settings.overheadPercent}
          preparations={preparations}
          priceCents={product.priceCents}
          productId={product.id}
          supplies={supplies}
        />
      }
      submitLabel="Guardar producto"
      title="Editar producto"
    />
  )
}
