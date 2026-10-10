import { SPRITES } from "@/lib/catalog"
import { cn } from "@/lib/utils"

export function SpriteIcon({
  symbol,
  className,
  style,
}: {
  symbol: string
  className?: string
  style?: React.CSSProperties
}) {
  const vb = SPRITES[symbol]?.viewBox
  if (!vb) return null
  return (
    <svg
      viewBox={vb.join(" ")}
      className={cn("overflow-visible", className)}
      style={style}
      aria-hidden
    >
      <use
        href={`#${symbol}`}
        x={vb[0]}
        y={vb[1]}
        width={vb[2]}
        height={vb[3]}
      />
    </svg>
  )
}
