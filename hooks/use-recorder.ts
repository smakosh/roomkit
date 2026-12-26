"use client"

import * as React from "react"

const RATE = 16000
const SPEECH = 0.018
const SILENCE_MS = 1100
const IDLE_MS = 7000
const MAX_MS = 20000

function base64(bytes: Uint8Array) {
  let out = ""
  for (let i = 0; i < bytes.length; i += 0x8000)
    out += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(out)
}

async function toWav(blob: Blob) {
  const ctx = new AudioContext()
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer())
    const offline = new OfflineAudioContext(
      1,
      Math.max(1, Math.ceil(decoded.duration * RATE)),
      RATE
    )
    const source = offline.createBufferSource()
    source.buffer = decoded
    source.connect(offline.destination)
    source.start()
    const samples = (await offline.startRendering()).getChannelData(0)
    const bytes = new Uint8Array(44 + samples.length * 2)
    const view = new DataView(bytes.buffer)
    const text = (at: number, s: string) =>
      [...s].forEach((c, i) => view.setUint8(at + i, c.charCodeAt(0)))
    text(0, "RIFF")
    view.setUint32(4, 36 + samples.length * 2, true)
    text(8, "WAVEfmt ")
    view.setUint32(16, 16, true)
    view.setUint16(20, 1, true)
    view.setUint16(22, 1, true)
    view.setUint32(24, RATE, true)
    view.setUint32(28, RATE * 2, true)
    view.setUint16(32, 2, true)
    view.setUint16(34, 16, true)
    text(36, "data")
    view.setUint32(40, samples.length * 2, true)
    samples.forEach((s, i) =>
      view.setInt16(44 + i * 2, Math.max(-1, Math.min(1, s)) * 0x7fff, true)
    )
    return base64(bytes)
  } finally {
    void ctx.close()
  }
}

interface Session {
  stream: MediaStream
  ctx: AudioContext
  recorder: MediaRecorder
  timer: ReturnType<typeof setInterval>
  send: boolean
}

export function useRecorder({
  onClip,
  onError,
}: {
  onClip: (wav: string) => void
  onError: (message: string) => void
}) {
  const [listening, setListening] = React.useState(false)
  const levelRef = React.useRef<HTMLSpanElement>(null)
  const session = React.useRef<Session | null>(null)
  const handlers = React.useRef({ onClip, onError })
  React.useEffect(() => {
    handlers.current = { onClip, onError }
  })

  const wanted = React.useRef(false)
  const opening = React.useRef(false)

  const finish = React.useCallback((send: boolean) => {
    wanted.current = false
    const s = session.current
    if (!s) return
    s.send = send
    clearInterval(s.timer)
    if (s.recorder.state !== "inactive") s.recorder.stop()
  }, [])

  const start = React.useCallback(async () => {
    wanted.current = true
    if (session.current || opening.current) return
    if (!navigator.mediaDevices?.getUserMedia)
      return handlers.current.onError("This browser can't record audio")
    let stream: MediaStream
    opening.current = true
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true },
      })
    } catch {
      return handlers.current.onError(
        "Microphone blocked. Allow it in the address bar, or type instead."
      )
    } finally {
      opening.current = false
    }
    if (!wanted.current) return stream.getTracks().forEach((t) => t.stop())
    const ctx = new AudioContext()
    const analyser = ctx.createAnalyser()
    analyser.fftSize = 1024
    ctx.createMediaStreamSource(stream).connect(analyser)
    const buffer = new Float32Array(analyser.fftSize)
    const recorder = new MediaRecorder(stream)
    const chunks: Blob[] = []
    const began = Date.now()
    let spoke = false
    let lastVoice = began
    const timer = setInterval(() => {
      analyser.getFloatTimeDomainData(buffer)
      const rms = Math.sqrt(
        buffer.reduce((sum, v) => sum + v * v, 0) / buffer.length
      )
      levelRef.current?.style.setProperty(
        "--level",
        Math.min(1, rms * 9).toFixed(3)
      )
      const now = Date.now()
      if (rms > SPEECH) {
        spoke = true
        lastVoice = now
      }
      if (spoke && now - lastVoice > SILENCE_MS) finish(true)
      else if (!spoke && now - began > IDLE_MS) {
        finish(false)
        handlers.current.onError(
          "I didn’t hear anything. Say it again, or type."
        )
      } else if (now - began > MAX_MS) finish(spoke)
    }, 60)
    const current: Session = { stream, ctx, recorder, timer, send: false }
    session.current = current
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data)
    recorder.onstop = async () => {
      session.current = null
      setListening(false)
      levelRef.current?.style.setProperty("--level", "0")
      stream.getTracks().forEach((t) => t.stop())
      void ctx.close()
      if (!current.send) return
      try {
        handlers.current.onClip(
          await toWav(new Blob(chunks, { type: recorder.mimeType }))
        )
      } catch {
        handlers.current.onError("Couldn't read that recording, try again")
      }
    }
    recorder.start()
    setListening(true)
  }, [finish])

  React.useEffect(() => () => finish(false), [finish])

  return {
    listening,
    levelRef,
    start,
    stop: React.useCallback(() => finish(true), [finish]),
    cancel: React.useCallback(() => finish(false), [finish]),
  }
}
