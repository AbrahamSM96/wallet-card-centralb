'use client'

type QuickFilterProps = {
  label: string
  onClick: () => void
}

/**
 * Renders a text-button shortcut for one count in the result summary.
 *
 * @param props - Shortcut label and action.
 * @param props.label - Count and filter name.
 * @param props.onClick - Applies the shortcut filter.
 */
export function QuickFilter({
  label,
  onClick,
}: QuickFilterProps): React.JSX.Element {
  return (
    <button
      className="min-h-11 rounded-lg px-2 text-sm font-semibold text-cacao underline decoration-caramelo/60 decoration-2 underline-offset-4 transition-colors hover:text-chocolate focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  )
}
