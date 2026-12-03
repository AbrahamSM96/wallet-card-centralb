type ProductGradientPreviewProps = {
  emoji: string
  fromColor: string
  name: string
  toColor: string
}

/**
 * Renders a live approximation of the product tile used by the menu.
 *
 * @param props - Visible product identity and gradient colors.
 * @param props.emoji - Product emoji.
 * @param props.fromColor - Gradient start color.
 * @param props.name - Product display name.
 * @param props.toColor - Gradient end color.
 */
export function ProductGradientPreview({
  emoji,
  fromColor,
  name,
  toColor,
}: ProductGradientPreviewProps): React.JSX.Element {
  return (
    <div
      className="flex min-h-32 flex-col justify-between rounded-[20px] p-5 text-white shadow-sm"
      style={{
        background: `linear-gradient(135deg, ${safeColor(fromColor)}, ${safeColor(toColor)})`,
      }}
    >
      <span aria-hidden="true" className="text-3xl">
        {emoji || '🍫'}
      </span>
      <span className="mt-6 text-lg font-semibold">
        {name || 'Nombre del producto'}
      </span>
    </div>
  )
}

/**
 * Falls back to the brand brown when a color input is incomplete.
 *
 * @param value - Raw color input value.
 */
function safeColor(value: string): string {
  return /^#[0-9a-f]{6}$/i.test(value) ? value : '#3d1f0d'
}
