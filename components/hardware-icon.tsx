import type { HardwareKind, Tool } from "@/lib/assembly/types"
import { cn } from "@/lib/utils"

const THREAD = Array.from(
  { length: 7 },
  (_, i) => `M20 ${20 + i * 3.4}l8 -2`
).join("")

const HARDWARE: Record<HardwareKind, React.ReactNode> = {
  dowel: (
    <>
      <path d="M19 9q5-4 10 0v30q-5 4-10 0Z" />
      <path d="M21.5 9v30M24 8v32M26.5 9v30" />
    </>
  ),
  "cam-bolt": (
    <>
      <path d="M20 6h8v4l-2 2v6h2v4h-8v-4h2v-6l-2-2Z" />
      <path d="M21 22h6v18l-3 3-3-3Z" />
      <path d="M21 27l6-2M21 32l6-2M21 37l6-2" />
    </>
  ),
  "cam-lock": (
    <>
      <ellipse cx="24" cy="16" rx="13" ry="7" />
      <path d="M11 16v14c0 4 6 7 13 7s13-3 13-7V16" />
      <path d="M18 14l12 4M20 18l8-4" />
      <path d="M31 24v8h6" />
    </>
  ),
  confirmat: (
    <>
      <path d="M17 5h14l-3 5v8h-8v-8Z" />
      <path d="M20 18h8v20l-4 6-4-6Z" />
      <path d={THREAD} />
    </>
  ),
  screw: (
    <>
      <path d="M14 8q10-6 20 0l-6 6h-8Z" />
      <path d="M20 14h8v22l-4 8-4-8Z" />
      <path d={THREAD} />
      <path d="M21 8h6M24 6v4" />
    </>
  ),
  bolt: (
    <>
      <path d="M13 14q0-7 11-7t11 7Z" />
      <path d="M20 14h8v27h-8Z" />
      <path d={THREAD} />
    </>
  ),
  "barrel-nut": (
    <>
      <path d="M9 18q0-5 5-5h24v14H14q-5 0-5-5Z" />
      <circle cx="26" cy="20" r="4" />
      <path d="M38 13q3 7 0 14" />
    </>
  ),
  nut: (
    <>
      <path d="M15 10h18l8 13-8 13H15L7 23Z" />
      <circle cx="24" cy="23" r="7" />
    </>
  ),
  washer: (
    <>
      <circle cx="24" cy="24" r="15" />
      <circle cx="24" cy="24" r="6" />
    </>
  ),
  nail: (
    <>
      <path d="M16 8h16v3H16ZM22.5 11h3v26L24 42l-1.5-5Z" />
    </>
  ),
  angle: (
    <>
      <path d="M12 8h9v22h17v9H12Z" />
      <circle cx="16.5" cy="15" r="2" />
      <circle cx="31" cy="34.500" r="2" />
    </>
  ),
  plate: (
    <>
      <rect x="9" y="14" width="30" height="20" rx="3" />
      <circle cx="16" cy="24" r="2.600" />
      <circle cx="32" cy="24" r="2.600" />
    </>
  ),
  hinge: (
    <>
      <circle cx="15" cy="24" r="9" />
      <path d="M22 18h17v12H22" />
      <circle cx="33" cy="24" r="2" />
      <circle cx="15" cy="24" r="4" />
    </>
  ),
  rail: (
    <>
      <path d="M5 30 39 12l4 4L9 34Z" />
      <path d="M9 34v4l34-18v-4" />
      <circle cx="16" cy="28" r="1" />
      <circle cx="33" cy="19" r="1" />
    </>
  ),
  "shelf-pin": (
    <>
      <path d="M8 20h16v8H8Z" />
      <path d="M24 15h5v18h-5ZM29 24h11v6H29" />
    </>
  ),
  plug: (
    <>
      <ellipse cx="24" cy="16" rx="13" ry="6" />
      <path d="M11 16q0 6 13 6t13-6M18 22v13h12V22" />
    </>
  ),
  glide: (
    <>
      <ellipse cx="24" cy="26" rx="14" ry="7" />
      <path d="M10 26v4q0 7 14 7t14-7v-4M24 26V9" />
    </>
  ),
  foot: (
    <>
      <path d="M14 22h20l-3 16H17ZM20 22V10h8v12" />
    </>
  ),
  caster: (
    <>
      <path d="M24 5v9M15 14h18l-3 12H18Z" />
      <circle cx="24" cy="32" r="10" />
      <circle cx="24" cy="32" r="3" />
    </>
  ),
  knob: (
    <>
      <circle cx="24" cy="18" r="11" />
      <path d="M20 29v10h8V29" />
    </>
  ),
  handle: (
    <>
      <path d="M8 32V20q0-5 5-5h22q5 0 5 5v12M8 32h6V22h20v10h6" />
    </>
  ),
  strap: (
    <>
      <path d="M8 14h12v10H8ZM28 26h12v10H28ZM20 17q12 0 14 9M20 21q8 0 10 5" />
    </>
  ),
  "wall-plug": (
    <>
      <path d="M18 7h12v5l-2 3v22l-4 5-4-5V15l-2-3Z" />
      <path d="M24 15v22M20 20h8M20 26h8M20 32h8" />
    </>
  ),
  "hex-key": <path d="M14 6v28q0 6 6 6h18v-5H21q-2 0-2-2V6Z" />,
  spanner: (
    <path d="M12 7l6 6-3 5-6-1Q6 9 12 7ZM16 16l19 19 5-1 1 5-4 4-5-1-1-5L12 20" />
  ),
  spring: <path d="M12 10q12-6 24 0t-24 8 24 0-24 8 24 0-24 8 24 0-24 6" />,
  clip: <path d="M14 38V14q0-6 7-6t7 6v20q0 4-4 4t-4-4V16" />,
  other: (
    <>
      <path d="M24 7 39 16v16L24 41 9 32V16Z" />
      <path d="M9 16l15 9 15-9M24 25v16" />
    </>
  ),
}

const TOOLS: Record<Tool, React.ReactNode> = {
  hands: (
    <path d="M15 42V26l-5-7q2-4 6 0l3 4V9q0-3 3-3t3 3v11l2-13q3-1 4 2l-1 12 3-9q3 0 3 3l-2 14q0 9-6 13Z" />
  ),
  "hex-key": HARDWARE["hex-key"],
  phillips: (
    <>
      <path d="M19 5h10v18H19ZM22 23h4v16l-2 4-2-4Z" />
      <path d="M22.500 8v12M25.500 8v12" />
    </>
  ),
  flat: (
    <>
      <path d="M19 5h10v18H19ZM22.500 23h3v14h1.500v5h-6v-5h1.500Z" />
      <path d="M22.500 8v12M25.500 8v12" />
    </>
  ),
  hammer: <path d="M9 9h22l7 6-7 5H9ZM18 20h7v23h-7Z" />,
  mallet: <path d="M8 7h32v15H8ZM20 22h8v21h-8Z" />,
  spanner: HARDWARE.spanner,
  pliers: <path d="M19 5q-4 8 2 14L10 42h6l8-17 8 17h6L27 19q6-6 2-14l-5 9Z" />,
  drill: (
    <path d="M6 13h24v11H22l-2 6h-8l2-6H6ZM30 15h6l6 3.500-6 3.500h-6ZM12 30h9v11h-9Z" />
  ),
  pencil: <path d="M31 6l9 9-23 23-11 3 3-11ZM27 10l9 9" />,
  level: (
    <>
      <rect x="4" y="17" width="40" height="14" rx="3" />
      <rect x="17" y="20" width="14" height="8" rx="4" />
      <circle cx="24" cy="24" r="2" />
    </>
  ),
  knife: <path d="M8 30h18v8H8ZM26 30 42 12v18ZM26 30h16" />,
}

const Icon = ({
  children,
  className,
  weight = 1.7,
}: {
  children: React.ReactNode
  className?: string
  weight?: number
}) => (
  <svg
    viewBox="0 0 48 48"
    aria-hidden
    className={cn("size-10", className)}
    fill="var(--face)"
    stroke="currentColor"
    strokeWidth={weight}
    strokeLinejoin="round"
    strokeLinecap="round"
  >
    {children}
  </svg>
)

export const HardwareIcon = ({
  kind,
  className,
}: {
  kind: HardwareKind
  className?: string
}) => <Icon className={className}>{HARDWARE[kind]}</Icon>

export const ToolIcon = ({
  tool,
  className,
}: {
  tool: Tool
  className?: string
}) => (
  <Icon className={className} weight={3.4}>
    {TOOLS[tool]}
  </Icon>
)
