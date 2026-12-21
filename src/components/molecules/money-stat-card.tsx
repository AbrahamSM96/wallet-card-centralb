import { cn } from '@/lib/utils'

type MoneyStatCardProps = {
  className?: string
  /** Lead metric of the group: larger figure and a warmer border. */
  emphasis?: boolean
  hint?: string
  label: string
  value: string
}

/**
 * Renders one metric whose value is already formatted (money, count, percent).
 *
 * @param props - Metric label, formatted value and optional hint.
 * @param props.className - Extra classes, e.g. grid spans.
 * @param props.emphasis - Whether this is the lead metric of its group.
 * @param props.hint - Small supporting text under the value.
 * @param props.label - Metric label.
 * @param props.value - Formatted metric value.
 */
export function MoneyStatCard({
  className,
  emphasis = false,
  hint,
  label,
  value,
}: MoneyStatCardProps): React.JSX.Element {
  return (
    <div
      className={cn(
        'min-w-0 rounded-[20px] border bg-white p-4',
        emphasis ? 'border-caramelo' : 'border-cacao/20',
        className
      )}
    >
      <p className="text-sm text-cacao">{label}</p>
      <p
        className={cn(
          'mt-1 font-semibold break-words tabular-nums',
          emphasis ? 'text-3xl sm:text-4xl' : 'text-xl sm:text-2xl'
        )}
      >
        {value}
      </p>
      {hint ? (
        <p className={cn('mt-1 text-cacao', emphasis ? 'text-sm' : 'text-xs')}>
          {hint}
        </p>
      ) : null}
    </div>
  )
}
