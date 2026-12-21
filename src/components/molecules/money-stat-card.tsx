type MoneyStatCardProps = {
  hint?: string
  label: string
  value: string
}

/**
 * Renders one metric whose value is already formatted (money, count, percent).
 *
 * @param props - Metric label, formatted value and optional hint.
 * @param props.hint - Small supporting text under the value.
 * @param props.label - Metric label.
 * @param props.value - Formatted metric value.
 */
export function MoneyStatCard({
  hint,
  label,
  value,
}: MoneyStatCardProps): React.JSX.Element {
  return (
    <div className="min-w-0 rounded-[20px] border border-cacao/20 bg-white p-4">
      <p className="text-sm text-cacao">{label}</p>
      <p className="mt-1 text-2xl font-semibold break-words sm:text-3xl">
        {value}
      </p>
      {hint ? <p className="mt-1 text-xs text-cacao">{hint}</p> : null}
    </div>
  )
}
