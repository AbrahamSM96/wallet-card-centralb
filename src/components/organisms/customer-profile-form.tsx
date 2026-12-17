'use client'

import { updateCustomerAction } from '@/app/(admin)/admin/actions'
import { Alert } from '@/components/atoms/alert'
import { Button } from '@/components/atoms/button'
import { Input } from '@/components/atoms/input'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import { formatMexicanPhone } from '@/lib/claim-delivery'
import { useActionState, useState } from 'react'

type CustomerProfileFormProps = {
  customer: {
    birthday: string | null
    email: string | null
    id: string
    isDraft: boolean
    name: string
    phone: string
  }
}

/**
 * Lets the admin correct a customer's identity data behind an edit toggle.
 *
 * @param props - Current customer values.
 * @param props.customer - Customer identity shown as form defaults.
 */
export function CustomerProfileForm({
  customer,
}: CustomerProfileFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(updateCustomerAction, {})
  const [editing, setEditing] = useState(customer.isDraft)

  return (
    <section className="space-y-4 rounded-[24px] border border-cacao/20 bg-white p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-semibold">Datos del cliente</h2>
          {customer.isDraft ? (
            <p className="mt-1 text-sm text-cacao">
              Cliente creado desde un pedido. Revisa su nombre, agrega el
              cumpleaños si lo tienes y emite su tarjeta.
            </p>
          ) : null}
        </div>
        {editing ? null : (
          <Button
            onClick={() => setEditing(true)}
            type="button"
            variant="outline"
          >
            Editar datos
          </Button>
        )}
      </div>
      {editing ? (
        <form action={formAction} className="grid gap-5 sm:grid-cols-2">
          <Input name="customerId" type="hidden" value={customer.id} />
          <FormField
            defaultValue={customer.name}
            id="edit-name"
            label="Nombre"
            name="name"
            required
          />
          <FormField
            autoComplete="tel"
            defaultValue={formatMexicanPhone(customer.phone)}
            id="edit-phone"
            inputMode="tel"
            label="Celular"
            name="phone"
            required
          />
          <FormField
            autoComplete="email"
            defaultValue={customer.email ?? ''}
            id="edit-email"
            label="Correo (opcional)"
            name="email"
            type="email"
          />
          <FormField
            defaultValue={customer.birthday ?? ''}
            id="edit-birthday"
            label="Cumpleaños (opcional)"
            name="birthday"
            type="date"
          />
          <div className="flex flex-wrap gap-3 sm:col-span-2">
            <SubmitButton pendingLabel="Guardando…">
              Guardar cambios
            </SubmitButton>
            <Button
              onClick={() => setEditing(false)}
              type="button"
              variant="ghost"
            >
              Cerrar
            </Button>
          </div>
        </form>
      ) : null}
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
    </section>
  )
}
