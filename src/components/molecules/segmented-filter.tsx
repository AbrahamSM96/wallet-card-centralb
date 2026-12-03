'use client'

import { cn } from '@/lib/utils'

type SegmentedOption<T extends string> = {
  label: string
  value: T
}

type SegmentedFilterProps<T extends string> = {
  label: string
  onChange: (value: T) => void
  options: readonly SegmentedOption<T>[]
  value: T
}

/**
 * Renders an accessible segmented control for a small set of filters.
 *
 * @param props - Group label, options, and selected value.
 * @param props.label - Accessible group label.
 * @param props.onChange - Called with the selected option.
 * @param props.options - Available segment labels and values.
 * @param props.value - Currently selected value.
 */
export function SegmentedFilter<T extends string>({
  label,
  onChange,
  options,
  value,
}: SegmentedFilterProps<T>): React.JSX.Element {
  return (
    <fieldset className="m-0 max-w-full min-w-0 overflow-x-auto rounded-xl border border-cacao/25 bg-white p-1">
      <legend className="sr-only">{label}</legend>
      <div className="flex w-max min-w-full gap-1">
        {options.map((option) => (
          <button
            aria-pressed={value === option.value}
            className={cn(
              'min-h-11 shrink-0 rounded-lg px-3 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none',
              value === option.value
                ? 'bg-noche text-white'
                : 'text-chocolate hover:bg-crema'
            )}
            key={option.value}
            onClick={() => onChange(option.value)}
            type="button"
          >
            {option.label}
          </button>
        ))}
      </div>
    </fieldset>
  )
}
