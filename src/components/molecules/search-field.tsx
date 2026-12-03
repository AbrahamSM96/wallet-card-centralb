'use client'

import { Input } from '@/components/atoms/input'
import { Search, X } from 'lucide-react'
import type { ChangeEvent } from 'react'

type SearchFieldProps = {
  id: string
  label: string
  onChange: (value: string) => void
  placeholder: string
  value: string
}

/**
 * Renders a live search field with an accessible label and clear action.
 *
 * @param props - Search value, label, and change handler.
 * @param props.id - Input identifier used by the label.
 * @param props.label - Accessible label text.
 * @param props.onChange - Called with the next search text.
 * @param props.placeholder - Input placeholder.
 * @param props.value - Current search text.
 */
export function SearchField({
  id,
  label,
  onChange,
  placeholder,
  value,
}: SearchFieldProps): React.JSX.Element {
  /**
   * Forwards the typed text to the catalog.
   *
   * @param event - Search input event.
   */
  function handleChange(event: ChangeEvent<HTMLInputElement>): void {
    onChange(event.currentTarget.value)
  }

  return (
    <search className="relative">
      <label className="sr-only" htmlFor={id}>
        {label}
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-cacao"
      />
      <Input
        autoComplete="off"
        className="h-11 pr-11 pl-10"
        enterKeyHint="search"
        id={id}
        inputMode="search"
        onChange={handleChange}
        placeholder={placeholder}
        type="text"
        value={value}
      />
      {value ? (
        <button
          aria-label="Limpiar búsqueda"
          className="absolute top-1/2 right-0 flex size-11 -translate-y-1/2 items-center justify-center rounded-lg text-cacao transition-colors hover:bg-crema hover:text-chocolate focus-visible:ring-3 focus-visible:ring-caramelo/40 focus-visible:outline-none"
          onClick={() => onChange('')}
          type="button"
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </search>
  )
}
