import { updateProductAction } from '@/app/(admin)/admin/productos/actions'
import { ProductFormTemplate } from '@/components/templates/product-form-template'
import { productIdSchema } from '@/domain/catalog/product'
import { requireAdmin } from '@/infrastructure/auth/require-admin'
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

  return (
    <ProductFormTemplate
      action={updateProductAction}
      product={product}
      submitLabel="Guardar producto"
      title="Editar producto"
    />
  )
}
