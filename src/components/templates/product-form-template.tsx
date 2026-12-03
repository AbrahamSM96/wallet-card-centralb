import { PageHeader } from '@/components/molecules/page-header'
import type { ProductFormAction } from '@/components/organisms/product-form'
import { ProductForm } from '@/components/organisms/product-form'
import type { Product } from '@/domain/catalog/product'
import type { ReactNode } from 'react'

type ProductFormTemplateProps = {
  action: ProductFormAction
  hasRecipe?: boolean
  product?: Product
  recipe?: ReactNode
  recipeIncomplete?: boolean
  submitLabel: string
  title: string
}

/**
 * Composes the product create or edit page.
 *
 * @param props - Form action, optional product, and page copy.
 * @param props.action - Authenticated product mutation.
 * @param props.hasRecipe - Whether the recipe controls the effective cost.
 * @param props.product - Existing product when editing.
 * @param props.recipe - Optional recipe editor shown after the product form.
 * @param props.recipeIncomplete - Whether the current recipe has rows without cost.
 * @param props.submitLabel - Submit button label.
 * @param props.title - Page heading.
 */
export function ProductFormTemplate({
  action,
  hasRecipe = false,
  product,
  recipe,
  recipeIncomplete = false,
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
        hasRecipe={hasRecipe}
        product={product}
        recipeIncomplete={recipeIncomplete}
        submitLabel={submitLabel}
      />
      {recipe}
    </div>
  )
}
