'use server'

import {
  productFormSchema,
  type ProductFormState,
  PRODUCTS_CACHE_TAG,
} from '@/domain/catalog/product'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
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

    const updated = await updateProduct(parsed.data.id, parsed.data)
    if (!updated) return { error: 'No encontramos el producto.' }
  } catch {
    return { error: 'No pudimos guardar el producto. Intenta de nuevo.' }
  }

  revalidateProductViews()
  redirect('/admin/productos')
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
