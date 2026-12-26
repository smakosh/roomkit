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

export function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" aria-hidden className={className}>
      <path
        fill="currentColor"
        d="M8 0a8 8 0 0 0-2.53 15.59c.4.07.55-.17.55-.38v-1.49c-2.23.49-2.7-.95-2.7-.95-.36-.92-.89-1.17-.89-1.17-.73-.5.05-.49.05-.49.81.06 1.23.83 1.23.83.72 1.23 1.88.87 2.34.67.07-.52.28-.87.5-1.07-1.77-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.01.08-2.11 0 0 .67-.21 2.2.82a7.6 7.6 0 0 1 4 0c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48v2.19c0 .21.15.46.55.38A8 8 0 0 0 8 0Z"
      />
    </svg>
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
