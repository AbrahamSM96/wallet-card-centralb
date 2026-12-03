import { PageHeader } from '@/components/molecules/page-header'
import type { ProductFormAction } from '@/components/organisms/product-form'
import { ProductForm } from '@/components/organisms/product-form'
import type { Product } from '@/domain/catalog/product'

type ProductFormTemplateProps = {
  action: ProductFormAction
  product?: Product
  submitLabel: string
  title: string
}

/**
 * Composes the product create or edit page.
 *
 * @param props - Form action, optional product, and page copy.
 * @param props.action - Authenticated product mutation.
 * @param props.product - Existing product when editing.
 * @param props.submitLabel - Submit button label.
 * @param props.title - Page heading.
 */
export function ProductFormTemplate({
  action,
  product,
  submitLabel,
  title,
}: ProductFormTemplateProps): React.JSX.Element {
  return (
    <div className="space-y-6">
      <PageHeader
        description="Los cambios se reflejan en el panel y en la API pública del menú."
        eyebrow="Catálogo"
        title={title}
      />
      <ProductForm
        action={action}
        product={product}
        submitLabel={submitLabel}
      />
    </div>
  )
}
