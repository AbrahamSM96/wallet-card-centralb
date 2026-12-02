'use client'

import { Alert } from '@/components/atoms/alert'
import { Input } from '@/components/atoms/input'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import { PrivacyConsentField } from '@/components/molecules/privacy-consent-field'
import { useActionState } from 'react'

export type PublicRegistrationAction = (
  previousState: PublicRegistrationFormState,
  formData: FormData
) => Promise<PublicRegistrationFormState>

export type PublicRegistrationFormState = {
  error?: string
}

type PublicCustomerRegistrationFormProps = {
  action: PublicRegistrationAction
  hiddenFields?: Record<string, string>
}

/**
 * Renders the shared public customer identity and privacy form.
 *
 * @param props - Action and route-specific hidden values.
 * @param props.action - Server action responsible for the registration flow.
 * @param props.hiddenFields - Validated hidden values required by the action.
 */
export function PublicCustomerRegistrationForm({
  action,
  hiddenFields = {},
}: PublicCustomerRegistrationFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(action, {})
  return (
    <form action={formAction} className="space-y-5">
      <Input
        aria-hidden="true"
        autoComplete="off"
        className="hidden"
        name="website"
        tabIndex={-1}
      />
      {Object.entries(hiddenFields).map(([name, value]) => (
        <Input key={name} name={name} type="hidden" value={value} />
      ))}
      <FormField id="name" label="Nombre" name="name" required />
      <FormField
        autoComplete="email"
        id="email"
        label="Correo"
        name="email"
        required
        type="email"
      />
      <FormField
        autoComplete="tel"
        id="phone"
        inputMode="tel"
        label="Celular"
        name="phone"
        placeholder="771 123 4567"
        required
      />
      <FormField
        id="birthday"
        label="Cumpleaños"
        name="birthday"
        required
        type="date"
      />
      <PrivacyConsentField />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <SubmitButton pendingLabel="Creando tu tarjeta…">
        Obtener mi tarjeta
      </SubmitButton>
    </form>
  )
}
