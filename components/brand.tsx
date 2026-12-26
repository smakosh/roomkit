import { cn } from "@/lib/utils"

export function Mark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      aria-hidden
      className={cn("size-8", className)}
      strokeLinejoin="round"
      strokeWidth="2.2"
      stroke="var(--line)"
    >
      <path d="M20 3 36 12 20 21 4 12Z" fill="#ffdb00" />
      <path d="M4 12v16l16 9V21Z" fill="var(--face)" />
      <path d="M36 12v16l-16 9V21Z" fill="#0058a3" />
      <path d="M24.8 33.8V25l5.6-3.2v8.9" fill="var(--face)" />
    </svg>
  )
}

export function Wordmark({ className }: { className?: string }) {
  return (
    <span className={cn("flex items-center gap-2", className)}>
      <Mark />
      <span className="text-[1.45rem] leading-none font-extrabold tracking-[-0.055em]">
        roomkit
      </span>
    </span>
  )
}

export function Price({
  value,
  currency = "USD",
  className,
}: {
  value: number
  currency?: string
  className?: string
}) {
  const parts = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: value % 1 ? 2 : 0,
    maximumFractionDigits: value % 1 ? 2 : 0,
  }).formatToParts(value)
  const pick = (type: string) =>
    parts
      .filter((p) => p.type === type)
      .map((p) => p.value)
      .join("")
  const whole = parts
    .filter((p) => p.type === "integer" || p.type === "group")
    .map((p) => p.value)
    .join("")
  const cents = pick("fraction")
  return (
    <span
      className={cn(
        "num inline-flex items-start leading-none font-extrabold tracking-[-0.03em]",
        className
      )}
      aria-label={parts.map((p) => p.value).join("")}
    >
      <span className="mt-[0.12em] mr-[0.08em] text-[0.55em]">
        {pick("currency")}
      </span>
      {whole}
      {cents && (
        <span className="mt-[0.12em] ml-[0.06em] text-[0.55em]">{cents}</span>
      )}
    </span>
  )
}

export function Sprite({
  id,
  alt = "",
  className,
}: {
  id: string
  alt?: string
  className?: string
}) {
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={`/sprites/${id}.svg`}
      alt={alt}
      loading="lazy"
      decoding="async"
      draggable={false}
      className={cn("object-contain", className)}
    />
  )
}
