'use server'

import { revalidateProductCosting } from '@/app/(admin)/admin/costing-revalidation'
import {
  productFormSchema,
  type ProductFormState,
  productIdSchema,
  PRODUCTS_CACHE_TAG,
} from '@/domain/catalog/product'
import { productRecipeFormSchema } from '@/domain/costing/schemas'
import type { ProductRecipeItemInput } from '@/domain/costing/types'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
import {
  productHasRecipe,
  replaceProductRecipeItems,
} from '@/infrastructure/db/product-recipes'
import {
  createProduct,
  getProductById,
  updateProduct,
} from '@/infrastructure/db/products'
import { revalidatePath, revalidateTag } from 'next/cache'
import { redirect } from 'next/navigation'

/**
 * Creates one catalog product and invalidates the public response.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted product form input.
 */
export async function createProductAction(
  _previousState: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  await requireAdmin()
  const parsed = parseProductForm(formData)
  if (!parsed.success) {
    return {
      error:
        'Revisa los datos: precios con hasta dos decimales y máximo $1,000,000.',
    }
  }

  try {
    await createProduct(parsed.data)
  } catch (error) {
    if (isUniqueViolation(error)) {
      return { error: 'Ya existe un producto con ese ID.' }
    }
    return { error: 'No pudimos crear el producto. Intenta de nuevo.' }
  }

  revalidateProductViews()
  redirect('/admin/productos')
}

/**
 * Updates an existing product without allowing its id to change.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted product form input.
 */
export async function updateProductAction(
  _previousState: ProductFormState,
  formData: FormData
): Promise<ProductFormState> {
  await requireAdmin()
  const parsed = parseProductForm(formData)
  if (!parsed.success) {
    return {
      error:
        'Revisa los datos: precios con hasta dos decimales y máximo $1,000,000.',
    }
  }

  try {
    const existing = await getProductById(parsed.data.id)
    if (!existing) return { error: 'No encontramos el producto.' }

    const input = (await productHasRecipe(existing.id))
      ? { ...parsed.data, costCents: existing.costCents }
      : parsed.data
    const updated = await updateProduct(parsed.data.id, input)
    if (!updated) return { error: 'No encontramos el producto.' }
  } catch {
    return { error: 'No pudimos guardar el producto. Intenta de nuevo.' }
  }

  revalidateProductViews()
  redirect('/admin/productos')
}

export type RecipeFormState = {
  error?: string
  success?: string
}

/**
 * Replaces the recipe rows of one product.
 *
 * @param _previousState - Previous React action state.
 * @param formData - Untrusted recipe form input.
 */
export async function saveProductRecipeAction(
  _previousState: RecipeFormState,
  formData: FormData
): Promise<RecipeFormState> {
  await requireAdmin()
  const productId = productIdSchema.safeParse(formData.get('productId'))
  if (!productId.success) return { error: 'El producto no es válido.' }

  const kinds = formData.getAll('recipeKind').map(String)
  const referenceIds = formData.getAll('recipeId').map(String)
  const quantities = formData.getAll('recipeQuantity').map(String)

  if (
    kinds.length !== referenceIds.length ||
    kinds.length !== quantities.length
  ) {
    return { error: 'No pudimos leer los renglones de la receta.' }
  }

  const items = referenceIds.flatMap((referenceId, index) =>
    referenceId === ''
      ? []
      : [
          {
            kind: kinds[index],
            quantity: quantities[index] ?? '',
            referenceId,
          },
        ]
  )
  const parsed = productRecipeFormSchema.safeParse({ items })
  if (!parsed.success) {
    return {
      error:
        parsed.error.issues[0]?.message ?? 'Revisa los renglones de la receta.',
    }
  }

  const product = await getProductById(productId.data)
  if (!product) return { error: 'No encontramos el producto.' }

  const inputs: ProductRecipeItemInput[] = parsed.data.items.map((item) => ({
    preparationId: item.kind === 'preparation' ? item.referenceId : null,
    quantity: item.quantity,
    supplyId: item.kind === 'supply' ? item.referenceId : null,
  }))

  try {
    await replaceProductRecipeItems(productId.data, inputs)
  } catch {
    return { error: 'No pudimos guardar la receta. Intenta de nuevo.' }
  }

  revalidateProductCosting(productId.data)
  return { success: 'Receta guardada.' }
}

/**
 * Parses the shared create and edit form.
 *
 * @param formData - Untrusted product form input.
 */
function parseProductForm(
  formData: FormData
): ReturnType<typeof productFormSchema.safeParse> {
  return productFormSchema.safeParse({
    active: formData.get('active'),
    category: formData.get('category'),
    cost: formData.get('cost') ?? '',
    description: formData.get('description') ?? '',
    emoji: formData.get('emoji') ?? '',
    featured: formData.get('featured'),
    fromColor: formData.get('fromColor'),
    id: formData.get('id'),
    name: formData.get('name'),
    price: formData.get('price'),
    sortOrder: formData.get('sortOrder'),
    toColor: formData.get('toColor'),
  })
}

/**
 * Invalidates both the panel list and the tagged public catalog.
 */
function revalidateProductViews(): void {
  revalidateTag(PRODUCTS_CACHE_TAG, 'max')
  revalidatePath('/admin/productos')
}

/**
 * Detects PostgreSQL unique constraint violations from postgres.js.
 *
 * @param error - Unknown database failure.
 */
function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === '23505'
  )
}
