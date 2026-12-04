import type { ReactNode } from 'react'

type OrderFormSectionProps = {
  children: ReactNode
  title: string
}

/**
 * Wraps one labelled group of the order form in a white surface.
 *
 * @param props - Section title and content.
 * @param props.children - Section fields.
 * @param props.title - Visible heading of the section.
 */
export function OrderFormSection({
  children,
  title,
}: OrderFormSectionProps): React.JSX.Element {
  return (
    <section className="space-y-4 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-6">
      <h2 className="font-semibold">{title}</h2>
      {children}
    </section>
  )
}
