export const DEG = Math.PI / 180

export const TURN = Math.PI * 2

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(max, Math.max(min, value))

export const lerp = (from: number, to: number, amount: number): number =>
  from + (to - from) * amount

/** Exponential ease towards `target`, stable for any `dt`. */
export const easeTo = (current: number, target: number, rate: number, dt: number): number =>
  lerp(target, current, Math.exp(-rate * dt))

/** Linear move towards `target` that never overshoots. */
export const moveTo = (current: number, target: number, maxDelta: number): number =>
  Math.abs(target - current) <= maxDelta ? target : current + Math.sign(target - current) * maxDelta
