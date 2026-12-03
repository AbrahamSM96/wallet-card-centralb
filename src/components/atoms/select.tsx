import { cn } from '@/lib/utils'
import type { ComponentProps } from 'react'

type SelectProps = ComponentProps<'select'>

/**
 * Renders an accessible native select with the application's input styling.
 *
 * @param props - Select properties.
 * @param props.className - Optional classes appended to the defaults.
 */
export function Select({
  className,
  ...props
}: SelectProps): React.JSX.Element {
  return (
    <select
      className={cn(
        'h-9 w-full min-w-0 rounded-lg border border-input bg-transparent px-3 py-1 text-base transition-colors outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 md:text-sm',
        className
      )}
      {...props}
    />
  )
}
