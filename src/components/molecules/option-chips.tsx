'use client'

import { cn } from '@/lib/utils'

type OptionChip<T extends string> = {
  label: string
  value: T
}

type OptionChipsProps<T extends string> = {
  label: string
  onChange: (value: T) => void
  options: readonly OptionChip<T>[]
  value: T | null
}

/**
 * Renders a row of single-choice pill buttons (quick filters such as "Hoy").
 *
 * @param props - Group label, options, and the selected value (null = none).
 * @param props.label - Accessible group label.
 * @param props.onChange - Called with the chosen option value.
 * @param props.options - Visible labels and their values.
 * @param props.value - Selected value, or null when no chip is selected.
 */
export function OptionChips<T extends string>({
  label,
  onChange,
  options,
  value,
}: OptionChipsProps<T>): React.JSX.Element {
  return (
    <fieldset className="m-0 min-w-0 border-0 p-0">
      <legend className="sr-only">{label}</legend>
      <div className="flex gap-2 overflow-x-auto pb-1">
        {options.map((option) => {
          const pressed = option.value === value
          return (
            <button
              aria-pressed={pressed}
              className={cn(
                'inline-flex min-h-11 shrink-0 items-center rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none',
                pressed
                  ? 'border-noche bg-noche text-white'
                  : 'border-cacao/25 bg-white text-chocolate hover:border-caramelo/60 hover:bg-crema'
              )}
              key={option.value}
              onClick={() => onChange(option.value)}
              type="button"
            >
              {option.label}
            </button>
          )
        })}
      </div>
    </fieldset>
  )
}
