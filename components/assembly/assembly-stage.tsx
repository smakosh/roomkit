"use client"

import * as React from "react"

import type { Assembly } from "@/lib/assembly"
import {
  BASE_AZIMUTH,
  BASE_ELEVATION,
  projectionOf,
  renderScene,
  sceneOf,
  VIEW_H,
  VIEW_W,
} from "@/lib/assembly-scene"
import type { Product } from "@/lib/types"
import { cn } from "@/lib/utils"

const SPIN = 6
const STILL_HOLD = 4

export function AssemblyStage({
  assembly,
  product,
  figure,
  step,
  playing,
  onAdvance,
  onDone,
  className,
}: {
  assembly: Assembly
  product: Product
  figure: number
  step: number
  playing: boolean
  onAdvance: (next: number) => void
  onDone?: () => void
  className?: string
}) {
  const svgRef = React.useRef<SVGSVGElement>(null)
  const sceneRef = React.useRef<SVGGElement>(null)
  const readoutRef = React.useRef<HTMLSpanElement>(null)
  const time = React.useRef(0)
  const clock = React.useRef(0)
  const orbit = React.useRef({
    az: 0,
    el: 0,
    drag: null as null | [number, number],
  })
  const callbacks = React.useRef({ onAdvance, onDone, playing })
  React.useEffect(() => {
    callbacks.current = { onAdvance, onDone, playing }
  })

  const scene = React.useMemo(
    () => sceneOf(assembly, product),
    [assembly, product]
  )

  React.useEffect(() => {
    time.current = 0
  }, [step, assembly])

  React.useEffect(() => {
    const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches
    let raf = 0
    let last = performance.now()
    let spin = 0
    let finished = false
    const steps = assembly.steps
    const draw = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000)
      last = now
      clock.current += dt
      const done = step >= steps.length
      time.current += dt
      if (!done) {
        const hold = still ? STILL_HOLD : steps[step]!.duration
        if (time.current >= hold && callbacks.current.playing) {
          time.current = 0
          callbacks.current.onAdvance(step + 1)
        }
      } else {
        spin = still ? 0 : Math.min(1, time.current / SPIN)
        if (
          time.current >= (still ? STILL_HOLD : SPIN) &&
          !finished &&
          callbacks.current.playing
        ) {
          finished = true
          callbacks.current.onDone?.()
        }
      }
      const swing = still ? 0 : Math.sin(clock.current * 0.32) * 16
      const turn = done ? (1 - Math.cos(spin * Math.PI)) * 180 : 0
      const projection = projectionOf(
        scene,
        BASE_AZIMUTH + orbit.current.az + swing + turn,
        BASE_ELEVATION +
          orbit.current.el +
          (still ? 0 : Math.sin(clock.current * 0.21) * 3)
      )
      if (sceneRef.current)
        sceneRef.current.innerHTML = renderScene(
          scene,
          projection,
          done ? Infinity : step,
          still ? Number.MAX_VALUE : time.current
        )
      if (readoutRef.current) {
        const current = steps[Math.min(step, steps.length - 1)]!
        const fittings = current.hardware.reduce((s, h) => s + h.count, 0)
        readoutRef.current.textContent = done
          ? `${assembly.parts.length} parts · assembled`
          : `step ${step + 1}/${steps.length}${fittings ? ` · ${fittings} fittings` : ""}`
      }
      raf = requestAnimationFrame(draw)
    }
    raf = requestAnimationFrame(draw)
    return () => cancelAnimationFrame(raf)
  }, [assembly, step, scene])

  const onPointerDown = (e: React.PointerEvent) => {
    ;(e.target as Element).setPointerCapture?.(e.pointerId)
    orbit.current.drag = [e.clientX, e.clientY]
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = orbit.current.drag
    if (!drag) return
    orbit.current.az -= (e.clientX - drag[0]) * 0.45
    orbit.current.el = Math.min(
      40,
      Math.max(-20, orbit.current.el + (e.clientY - drag[1]) * 0.25)
    )
    orbit.current.drag = [e.clientX, e.clientY]
  }
  const onPointerUp = () => {
    orbit.current.drag = null
  }

  return (
    <figure
      className={cn(
        "asm relative bg-card ring-1 ring-foreground/15",
        className
      )}
    >
      <span className="asm-corner top-4 left-5 text-foreground">
        Fig. {figure}
      </span>
      <span className="asm-corner top-4 right-5 uppercase">
        {product.name} · {product.type ?? product.category}
      </span>
      <span className="asm-corner bottom-4 left-5 uppercase">Drag to turn</span>
      <span
        ref={readoutRef}
        className="asm-corner right-5 bottom-4 text-foreground tabular-nums"
      />
      <svg
        ref={svgRef}
        className="asm-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        role="img"
        aria-label={`${product.name} ${product.type ?? ""}, assembled step by step in 3D`}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        <g ref={sceneRef} />
      </svg>
    </figure>
  )
}
