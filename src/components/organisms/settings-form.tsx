'use client'

import { updateSettingsAction } from '@/app/(admin)/admin/actions'
import { Alert } from '@/components/atoms/alert'
import { Input } from '@/components/atoms/input'
import { Label } from '@/components/atoms/label'
import { SubmitButton } from '@/components/atoms/submit-button'
import { FormField } from '@/components/molecules/form-field'
import { TextAreaField } from '@/components/molecules/text-area-field'
import type { AdminSettings } from '@/infrastructure/db/admin-dashboard'
import { type ChangeEvent, useActionState } from 'react'

import type { SettingsPreviewValues } from './wallet-preview-data'

type SettingsFormProps = {
  onPreviewChange: (
    field: keyof Pick<
      SettingsPreviewValues,
      | 'birthdayPromoText'
      | 'firstRewardText'
      | 'rewardText'
      | 'stampsPerReward'
      | 'storeRelevantText'
    >,
    value: string
  ) => void
  settings: AdminSettings
}

/**
 * Edits loyalty goals, messages, and store coordinates.
 *
 * @param props - Persisted settings.
 * @param props.onPreviewChange - Live preview field callback.
 * @param props.settings - Current settings values.
 */
export function SettingsForm({
  onPreviewChange,
  settings,
}: SettingsFormProps): React.JSX.Element {
  const [state, formAction] = useActionState(updateSettingsAction, {})

  /**
   * Updates the preview goal while preserving the form's native value.
   *
   * @param event - Goal input change event.
   */
  function changeGoal(event: ChangeEvent<HTMLInputElement>): void {
    onPreviewChange('stampsPerReward', event.currentTarget.value)
  }

  /**
   * Updates the preview first-row reward text.
   *
   * @param event - Reward textarea change event.
   */
  function changeFirstReward(event: ChangeEvent<HTMLTextAreaElement>): void {
    onPreviewChange('firstRewardText', event.currentTarget.value)
  }

  /**
   * Updates the preview final reward text.
   *
   * @param event - Reward textarea change event.
   */
  function changeReward(event: ChangeEvent<HTMLTextAreaElement>): void {
    onPreviewChange('rewardText', event.currentTarget.value)
  }

  /**
   * Updates the preview birthday promotion.
   *
   * @param event - Birthday textarea change event.
   */
  function changeBirthdayPromo(event: ChangeEvent<HTMLTextAreaElement>): void {
    onPreviewChange('birthdayPromoText', event.currentTarget.value)
  }

  /**
   * Updates the preview Apple location message.
   *
   * @param event - Relevant-text textarea change event.
   */
  function changeRelevantText(event: ChangeEvent<HTMLTextAreaElement>): void {
    onPreviewChange('storeRelevantText', event.currentTarget.value)
  }

  return (
    <form
      action={formAction}
      className="grid min-w-0 gap-5 rounded-[24px] border border-cacao/20 bg-white p-5 sm:p-7"
    >
      <FormField
        defaultValue={settings.storeName}
        id="storeName"
        label="Nombre de la tienda"
        name="storeName"
        required
      />
      <FormField
        defaultValue={settings.stampsPerReward}
        id="stampsPerReward"
        label="Compras por premio (cada fila)"
        max={12}
        min={1}
        name="stampsPerReward"
        onChange={changeGoal}
        required
        type="number"
      />
      <div className="grid gap-5 rounded-xl border border-cacao/20 p-4 sm:grid-cols-2">
        <FormField
          defaultValue={settings.overheadPercent}
          id="overheadPercent"
          label="Gastos indirectos (%)"
          max={100}
          min={0}
          name="overheadPercent"
          required
          step="0.01"
          type="number"
        />
        <FormField
          defaultValue={settings.minMarginPercent}
          id="minMarginPercent"
          label="Margen mínimo (%)"
          max={100}
          min={0}
          name="minMarginPercent"
          required
          step="0.01"
          type="number"
        />
        <p className="text-xs text-cacao sm:col-span-2">
          Los gastos indirectos se suman al costo calculado de cada receta. Los
          productos por debajo del margen mínimo se marcan en la lista.
        </p>
      </div>
      <div className="flex items-center gap-3 rounded-xl border border-cacao/20 p-4">
        <Input
          className="size-4"
          defaultChecked={settings.publicRegistrationEnabled}
          id="publicRegistrationEnabled"
          name="publicRegistrationEnabled"
          type="checkbox"
        />
        <Label htmlFor="publicRegistrationEnabled">
          Registro público activo
        </Label>
      </div>
      <TextAreaField
        defaultValue={settings.firstRewardText}
        id="firstRewardText"
        label="Premio 1 (fila de arriba)"
        name="firstRewardText"
        onChange={changeFirstReward}
        required
      />
      <TextAreaField
        defaultValue={settings.rewardText}
        id="rewardText"
        label="Premio 2 (fila de abajo)"
        name="rewardText"
        onChange={changeReward}
        required
      />
      <TextAreaField
        defaultValue={settings.birthdayPromoText}
        id="birthdayPromoText"
        label="Promoción de cumpleaños"
        name="birthdayPromoText"
        onChange={changeBirthdayPromo}
        required
      />
      <FormField
        defaultValue={settings.storeLatitude}
        id="storeLatitude"
        label="Latitud"
        name="storeLatitude"
        required
        step="any"
        type="number"
      />
      <FormField
        defaultValue={settings.storeLongitude}
        id="storeLongitude"
        label="Longitud"
        name="storeLongitude"
        required
        step="any"
        type="number"
      />
      <div>
        <TextAreaField
          defaultValue={settings.storeRelevantText}
          id="storeRelevantText"
          label="Texto relevante cerca de la tienda"
          name="storeRelevantText"
          onChange={changeRelevantText}
          required
        />
      </div>
      <div className="space-y-3">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}
        <SubmitButton>Guardar configuración</SubmitButton>
      </div>
    </form>
  )
}
