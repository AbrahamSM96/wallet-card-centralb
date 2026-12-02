'use client'

import { Button } from '@/components/atoms/button'
import { FormField } from '@/components/molecules/form-field'
import type { FormEvent } from 'react'

type ManualCardCodeFormProps = {
  onResolve: (code: string) => Promise<void>
  pending: boolean
}

/**
 * Resolves a manually entered public card code through the shared scanner flow.
 *
 * @param props - Manual lookup state and callback.
 * @param props.onResolve - Shared QR/manual resolver.
 * @param props.pending - Whether a lookup is currently running.
 */
export function ManualCardCodeForm({
  onResolve,
  pending,
}: ManualCardCodeFormProps): React.JSX.Element {
  /**
   * Resolves the current form value through the shared lookup callback.
   *
   * @param event - Manual code form submission.
   */
  function handleSubmit(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    const value = formData.get('publicCode')
    void onResolve(typeof value === 'string' ? value : '')
  }

  return (
    <form className="space-y-3" onSubmit={handleSubmit}>
      <FormField
        autoCapitalize="characters"
        autoComplete="off"
        id="publicCode"
        label="Código de tarjeta"
        name="publicCode"
        placeholder="CB-6X4F"
        required
        spellCheck={false}
      />
      <Button className="w-full sm:w-auto" disabled={pending} type="submit">
        {pending ? 'Buscando…' : 'Buscar'}
      </Button>
    </form>
  )
}
