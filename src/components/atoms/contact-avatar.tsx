import { cn } from '@/lib/utils'

type ContactAvatarProps = {
  name: string
  size?: 'md' | 'sm'
}

/**
 * Circle with the contact's initials, like a chat app avatar.
 *
 * @param props - Contact name and avatar size.
 * @param props.name - Name the initials come from.
 * @param props.size - Visual size.
 */
export function ContactAvatar({
  name,
  size = 'md',
}: ContactAvatarProps): React.JSX.Element {
  const initials = name
    .split(/\s+/)
    .map((word) => word.match(/\p{L}/u)?.[0])
    .filter((letter) => letter !== undefined)
    .slice(0, 2)
    .map((letter) => letter.toUpperCase())
    .join('')
  return (
    <span
      aria-hidden="true"
      className={cn(
        'flex shrink-0 items-center justify-center rounded-full bg-caramelo/25 font-semibold text-chocolate',
        size === 'md' ? 'size-11 text-sm' : 'size-10 text-sm'
      )}
    >
      {initials || '#'}
    </span>
  )
}
