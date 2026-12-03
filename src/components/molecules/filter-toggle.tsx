'use client'

import { Checkbox } from '@/components/atoms/checkbox'

type FilterToggleProps = {
  checked: boolean
  label: string
  onChange: (checked: boolean) => void
}

/**
 * Renders a compact switch-like checkbox for boolean catalog filters.
 *
 * @param props - Toggle label and checked state.
 * @param props.checked - Whether the filter is active.
 * @param props.label - Visible toggle label.
 * @param props.onChange - Called with the next checked state.
 */
export function FilterToggle({
  checked,
  label,
  onChange,
}: FilterToggleProps): React.JSX.Element {
  return (
    <label className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-cacao/25 bg-white px-3 text-sm font-semibold transition-colors select-none has-[:checked]:border-noche has-[:checked]:bg-crema">
      <Checkbox
        checked={checked}
        className="size-4 accent-noche"
        onChange={(event) => onChange(event.currentTarget.checked)}
      />
      {label}
    </label>
  )
}
