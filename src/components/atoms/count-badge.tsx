type CountBadgeProps = {
  count: number
  /** Screen-reader suffix that explains the count. */
  label?: string
}

/**
 * Renders a small pill with a count, used next to navigation labels.
 *
 * @param props - Count and its accessible label.
 * @param props.count - Number shown in the pill.
 * @param props.label - Screen-reader suffix that explains the count.
 */
export function CountBadge({
  count,
  label,
}: CountBadgeProps): React.JSX.Element {
  return (
    <span className="ml-1.5 inline-flex min-w-5 justify-center rounded-full bg-caramelo px-1.5 text-xs font-semibold text-chocolate tabular-nums">
      {count}
      {label ? <span className="sr-only"> {label}</span> : null}
    </span>
  )
}
