'use client'

import { cn } from '@/lib/utils'

type FilterChipProps = {
  count: number
  label: string
  onClick: () => void
  pressed: boolean
}

/**
 * Renders one selectable category chip with its result count.
 *
 * @param props - Chip label, count, and selected state.
 * @param props.count - Number of products in this category.
 * @param props.label - Visible category label.
 * @param props.onClick - Selects this category.
 * @param props.pressed - Whether this chip is selected.
 */
export function FilterChip({
  count,
  label,
  onClick,
  pressed,
}: FilterChipProps): React.JSX.Element {
  return (
    <button
      aria-pressed={pressed}
      className={cn(
        'inline-flex min-h-11 shrink-0 items-center gap-2 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none',
        pressed
          ? 'border-noche bg-noche text-white'
          : 'border-cacao/25 bg-white text-chocolate hover:border-caramelo/60 hover:bg-crema'
      )}
      onClick={onClick}
      type="button"
    >
      <span>{label}</span>
      <span
        className={cn(
          'rounded-full px-2 py-0.5 text-xs tabular-nums',
          pressed ? 'bg-white/20 text-white' : 'bg-crema text-cacao'
        )}
      >
        {count}
      </span>
    </button>
  )
}
