'use client'

import { Button } from '@/components/atoms/button'
import { cn } from '@/lib/utils'
import type { ReactNode } from 'react'
import { useFormStatus } from 'react-dom'

type SubmitButtonProps = {
  children: ReactNode
  className?: string
  disabled?: boolean
  pendingLabel?: string
  variant?: 'default' | 'ghost' | 'outline'
}

/**
 * Disables a form submit button while its action is pending.
 *
 * @param props - Button labels and variant.
 * @param props.children - Idle label.
 * @param props.className - Extra classes; the 44px touch minimum stays.
 * @param props.disabled - Whether submission is unavailable.
 * @param props.pendingLabel - Label displayed during submission.
 * @param props.variant - shadcn button variant.
 */
export function SubmitButton({
  children,
  className,
  disabled = false,
  pendingLabel = 'Guardando…',
  variant = 'default',
}: SubmitButtonProps): React.JSX.Element {
  const { pending } = useFormStatus()
  return (
    <Button
      className={cn('min-h-11', className)}
      disabled={disabled || pending}
      type="submit"
      variant={variant}
    >
      {pending ? pendingLabel : children}
    </Button>
  )
}
