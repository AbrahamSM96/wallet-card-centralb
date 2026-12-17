import { Badge } from '@/components/atoms/badge'

type CardStateBadgeProps = {
  publicCode: string | null
  status: 'active' | 'flagged' | 'voided' | null
}

/**
 * Shows a wallet card code with its state in words, never by color alone.
 *
 * @param props - Card code and state.
 * @param props.publicCode - Public CB code, or null when there is no card.
 * @param props.status - Current card state, or null when there is no card.
 */
export function CardStateBadge({
  publicCode,
  status,
}: CardStateBadgeProps): React.JSX.Element {
  if (!publicCode || status === null || status === 'voided') {
    return <Badge tone="stone">Sin tarjeta</Badge>
  }
  if (status === 'flagged') {
    return <Badge tone="red">En revisión · {publicCode}</Badge>
  }
  return <Badge tone="green">{publicCode}</Badge>
}
