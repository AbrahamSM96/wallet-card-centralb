import { createProductAction } from '@/app/(admin)/admin/productos/actions'
import { ProductFormTemplate } from '@/components/templates/product-form-template'
import { requireAdmin } from '@/infrastructure/auth/require-admin'

/** Renders the new product form. */
export default async function NewProductPage(): Promise<React.JSX.Element> {
  await requireAdmin()
  return (
    <ProductFormTemplate
      action={createProductAction}
      submitLabel="Crear producto"
      title="Nuevo producto"
    />
  )
}
