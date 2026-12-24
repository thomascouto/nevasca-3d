export interface FrameClock {
  /** Milliseconds from any fixed origin. */
  now(): number
  requestFrame(callback: () => void): void
}

const MAX_FRAME_SECONDS = 0.1

/** Calls `onFrame` once per display frame with the elapsed seconds, capped after stalls. */
export function runFrameLoop(clock: FrameClock, onFrame: (dt: number) => void): void {
  let last = clock.now()
  const tick = () => {
    const now = clock.now()
    const dt = Math.min(MAX_FRAME_SECONDS, Math.max(0, (now - last) / 1000))
    last = now
    onFrame(dt)
    clock.requestFrame(tick)
  }
  clock.requestFrame(tick)
}
